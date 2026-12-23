import { Router } from "express";
import { adminUserSchema, reviewDecisionSchema } from "../../../shared/schemas";
import { audit, requireRole } from "../lib/auth";
import { db } from "../lib/db";
import { ApiError, body, conflict, notFound, pageOf, param, queryText } from "../lib/http";
import { sendMailQuietly } from "../lib/mail";
import { platformById } from "../../../shared/platforms";
import { assertFree, saveAccount } from "../lib/platforms";
import { projectMemberIds, recomputeAll, recomputeScore } from "../lib/score";
import { cardInclude, cardOf } from "../lib/view";

export function mentorRoutes() {
  const r = Router();
  r.use(requireRole("MENTOR", "ADMIN"));
  const include = { user: { include: cardInclude }, reviewer: { select: { name: true } }, project: true, achievement: true } as const;

  r.get("/queue", async (_req, res) => {
    const real = { user: { isSample: false } };
    const [pending, decided] = await Promise.all([
      db.review.findMany({ where: { ...real, status: "PENDING" }, include, orderBy: { createdAt: "asc" }, take: 100 }),
      db.review.findMany({ where: { ...real, status: { not: "PENDING" } }, include, orderBy: { decidedAt: "desc" }, take: 30 }),
    ]);
    const view = (v: (typeof pending)[number]) => ({
      id: v.id, kind: v.kind, status: v.status, note: v.note, score: v.score, feedback: v.feedback, createdAt: v.createdAt, decidedAt: v.decidedAt, reviewer: v.reviewer?.name ?? null, user: cardOf(v.user),
      title: v.project?.title ?? v.achievement?.title ?? (v.provider ? `${platformById(v.provider)!.name}: ${v.handle}` : "Portfolio"),
      account: v.provider && { provider: v.provider, handle: v.handle!, url: platformById(v.provider)!.url(v.handle!), claim: v.claim!, code: v.code! }, portfolioUrl: v.portfolioUrl,
      project: v.project && { id: v.project.id, summary: v.project.summary, role: v.project.role, liveUrl: v.project.liveUrl, repoUrl: v.project.repoUrl, prototypeUrl: v.project.prototypeUrl },
      achievement: v.achievement && { issuer: v.achievement.issuer, date: v.achievement.date, evidenceUrl: v.achievement.evidenceUrl, description: v.achievement.description },
      revocable: v.status === "APPROVED" && (!!v.project?.verifiedAt || !!v.achievement?.verifiedAt || v.kind === "PORTFOLIO" || v.kind === "ACCOUNT"),
    });
    res.json({ pending: pending.map(view), decided: decided.map(view) });
  });

  const affected = async (v: { userId: string; projectId: string | null }) => (v.projectId ? projectMemberIds(v.projectId) : [v.userId]);
  r.post("/reviews/:id", async (req, res) => {
    const { approve, score, feedback } = body(reviewDecisionSchema, req);
    const v = await db.review.findFirst({ where: { id: param(req), user: { isSample: false } }, include: { ...include, project: { include: { members: true } } } });
    if (!v) throw notFound("That review");
    if (v.userId === req.user!.id || v.project?.members.some((m) => m.userId === req.user!.id)) throw conflict("You cannot review your own work.");
    if (v.kind === "PORTFOLIO" && approve && score === null) throw new ApiError(400, "INVALID", "Check the highlighted fields.", { score: "Give a score from 0 to 100" });
    if (v.kind === "PORTFOLIO" && (score ?? 0) > 100) throw new ApiError(400, "INVALID", "Check the highlighted fields.", { score: "Give a score from 0 to 100" });
    if (v.kind === "ACCOUNT" && approve && score === null) throw new ApiError(400, "INVALID", "Check the highlighted fields.", { score: "Enter the number you see on the profile" });
    if (v.kind === "ACCOUNT" && approve) await assertFree(v.userId, v.provider!, v.handle!.toLowerCase());
    const now = new Date();
    const stamp = { verifiedAt: now, verifiedById: req.user!.id };
    await db.$transaction(async (tx) => {
      const { count } = await tx.review.updateMany({ where: { id: v.id, status: "PENDING" }, data: { status: approve ? "APPROVED" : "REJECTED", score: v.kind === "PORTFOLIO" || (v.kind === "ACCOUNT" && approve) ? score : null, feedback, reviewerId: req.user!.id, decidedAt: now } });
      if (!count) throw conflict("Another mentor already decided this.");
      if (approve && v.projectId) await tx.project.update({ where: { id: v.projectId }, data: stamp });
      if (approve && v.achievementId) await tx.achievement.update({ where: { id: v.achievementId }, data: stamp });
    });
    if (approve && v.kind === "ACCOUNT") await saveAccount(v.userId, v.provider!, { externalId: v.handle!.toLowerCase(), handle: v.handle!, value: score! }, req.user!.name);
    await recomputeAll(await affected(v));
    const title = v.project?.title ?? v.achievement?.title ?? (v.provider && `${platformById(v.provider)!.name}: ${v.handle}`) ?? v.portfolioUrl ?? "your portfolio";
    await audit(req.user!.id, approve ? "review.approve" : "review.reject", v.id, title);
    sendMailQuietly({ to: v.user.email, subject: approve ? "Your work was verified" : "A mentor asked for changes", lines: [`${req.user!.name} reviewed "${title}".`, feedback], action: { label: "Open your dashboard", path: "/dashboard" } });
    res.json({ ok: true });
  });
  r.post("/reviews/:id/revoke", async (req, res) => {
    const v = await db.review.findFirst({ where: { id: param(req), status: "APPROVED", user: { isSample: false } } });
    if (!v) throw notFound("That review");
    const clear = { verifiedAt: null, verifiedById: null };
    await db.$transaction([
      db.review.update({ where: { id: v.id }, data: { status: "REJECTED" } }),
      ...(v.projectId ? [db.project.update({ where: { id: v.projectId }, data: clear })] : []),
      ...(v.achievementId ? [db.achievement.update({ where: { id: v.achievementId }, data: clear })] : []),
    ]);
    if (v.kind === "ACCOUNT") await db.connectedAccount.deleteMany({ where: { userId: v.userId, provider: v.provider!, externalId: v.handle!.toLowerCase() } });
    await recomputeAll(await affected(v));
    await audit(req.user!.id, "review.revoke", v.id);
    res.json({ ok: true });
  });
  return r;
}

export function adminRoutes() {
  const r = Router();
  r.use(requireRole("ADMIN"));
  r.get("/overview", async (_req, res) => {
    const real = { isSample: false };
    const [students, mentors, suspended, projects, pending, teams] = await Promise.all([
      db.user.count({ where: { ...real, role: "STUDENT", onboardedAt: { not: null } } }), db.user.count({ where: { ...real, role: "MENTOR" } }), db.user.count({ where: { ...real, suspendedAt: { not: null } } }),
      db.project.count({ where: { status: "PUBLISHED", owner: real } }), db.review.count({ where: { status: "PENDING", user: real } }), db.team.count({ where: { owner: real } }),
    ]);
    res.json({ students, mentors, suspended, projects, pending, teams });
  });
  r.get("/users", async (req, res) => {
    const q = queryText(req, "q");
    const like = q ? { contains: q, mode: "insensitive" as const } : undefined;
    const where = { isSample: false, ...(like && { OR: [{ name: like }, { username: like }, { email: like }] }) };
    const page = pageOf(req);
    const [total, users] = await Promise.all([db.user.count({ where }), db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20 })]);
    res.json({ total, page, size: 20, users: users.map((u) => ({ id: u.id, name: u.name, username: u.username, email: u.email, role: u.role, suspended: !!u.suspendedAt, verified: !!u.emailVerifiedAt, createdAt: u.createdAt, isYou: u.id === req.user!.id })) });
  });
  r.patch("/users/:id", async (req, res) => {
    const input = body(adminUserSchema, req);
    const u = await db.user.findFirst({ where: { id: param(req), isSample: false } });
    if (!u) throw notFound("That user");
    if (u.id === req.user!.id) throw conflict("You cannot change your own role or suspend yourself.");
    if (input.role && input.role !== "STUDENT" && !u.emailVerifiedAt) throw conflict("This person has not confirmed their email yet.");
    await db.user.update({ where: { id: u.id }, data: { role: input.role, ...(input.suspended !== undefined && { suspendedAt: input.suspended ? new Date() : null }) } });
    if (input.suspended) await db.session.deleteMany({ where: { userId: u.id } });
    await recomputeScore(u.id);
    await audit(req.user!.id, "user.update", u.id, `${u.email} ${JSON.stringify(input)}`);
    res.json({ ok: true });
  });
  r.get("/projects", async (req, res) => {
    const q = queryText(req, "q");
    const list = await db.project.findMany({ where: { status: "PUBLISHED", owner: { isSample: false }, ...(q && { title: { contains: q, mode: "insensitive" } }) }, include: { owner: true }, orderBy: { publishedAt: "desc" }, take: 50 });
    res.json(list.map((p) => ({ id: p.id, title: p.title, owner: p.owner.username, hidden: !!p.hiddenAt, verified: !!p.verifiedAt, publishedAt: p.publishedAt })));
  });
  r.post("/projects/:id/:action", async (req, res) => {
    const action = param(req, "action");
    const p = await db.project.findFirst({ where: { id: param(req), owner: { isSample: false } } });
    if (!p || !["hide", "show"].includes(action)) throw notFound("That project");
    await db.project.update({ where: { id: p.id }, data: { hiddenAt: action === "hide" ? new Date() : null } });
    await recomputeAll(await projectMemberIds(p.id));
    await audit(req.user!.id, `project.${action}`, p.id, p.title);
    res.json({ ok: true });
  });
  r.get("/audit", async (_req, res) => {
    const list = await db.auditLog.findMany({ include: { actor: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
    res.json(list.map((a) => ({ id: a.id, actor: a.actor?.name ?? "System", action: a.action, detail: a.detail, at: a.createdAt })));
  });
  return r;
}

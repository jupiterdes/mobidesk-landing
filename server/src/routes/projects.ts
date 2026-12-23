import { Router, type Request } from "express";
import { memberSchema, pinsSchema, projectSchema } from "../../../shared/schemas";
import { aiFeedback } from "../lib/ai";
import { noDemo, requireMember, sameWorld } from "../lib/auth";
import { db } from "../lib/db";
import { ApiError, body, conflict, notFound, param } from "../lib/http";
import type { Limits } from "../lib/limits";
import { projectMemberIds, recomputeAll, recomputeScore } from "../lib/score";
import { assertOwned } from "../lib/upload";
import { projectInclude, projectView } from "../lib/view";

export function projectRoutes(limits: Limits) {
  const r = Router();
  const own = async (req: Request) => {
    const p = await db.project.findFirst({ where: { id: param(req), ownerId: req.user!.id } });
    if (!p) throw notFound("That project");
    return p;
  };

  r.get("/:id", async (req, res) => {
    const p = await db.project.findUnique({ where: { id: param(req) }, include: { ...projectInclude, feedback: { orderBy: { createdAt: "desc" }, take: 1 }, reviews: { where: { status: "PENDING" }, select: { id: true } } } });
    const me = req.user?.id;
    const inside = !!me && !!p?.members.some((m) => m.userId === me);
    const canModerate = !!req.user && !req.user.isDemo && req.user.role !== "STUDENT";
    const open = p && p.status === "PUBLISHED" && !p.hiddenAt && p.owner.visibility === "PUBLIC" && !p.owner.suspendedAt;
    if (!p || !(open || inside || canModerate)) throw notFound("That project");
    res.json({ ...projectView(p, me), pending: p.reviews.length > 0, feedback: p.ownerId === me && p.feedback[0] ? { model: p.feedback[0].model, content: p.feedback[0].content, createdAt: p.feedback[0].createdAt } : null });
  });

  r.post("/", requireMember, async (req, res) => {
    const { images, ...data } = body(projectSchema, req);
    if ((await db.project.count({ where: { ownerId: req.user!.id } })) >= 60) throw conflict("You can keep up to 60 projects.");
    await assertOwned(req.user!.id, [data.coverId, data.beforeId, data.afterId, ...images.map((i) => i.uploadId)]);
    const p = await db.project.create({
      data: { ...data, ownerId: req.user!.id, images: { create: images.map((i, order) => ({ ...i, order })) }, members: { create: { userId: req.user!.id, role: data.role, status: "ACCEPTED" } } },
    });
    res.status(201).json({ id: p.id });
  });

  r.put("/pins", requireMember, async (req, res) => {
    const { ids } = body(pinsSchema, req);
    const ownerId = req.user!.id;
    if ((await db.project.count({ where: { id: { in: ids }, ownerId, status: "PUBLISHED" } })) !== ids.length) throw conflict("Only your own published projects can be pinned.");
    await db.$transaction([db.project.updateMany({ where: { ownerId }, data: { pin: null } }), ...ids.map((id, pin) => db.project.update({ where: { id }, data: { pin } }))]);
    res.json({ ok: true });
  });

  r.put("/:id", requireMember, async (req, res) => {
    const { images, ...data } = body(projectSchema, req);
    const p = await own(req);
    await assertOwned(req.user!.id, [data.coverId, data.beforeId, data.afterId, ...images.map((i) => i.uploadId)]);
    // A mentor approved the old version, so the edited one starts unverified.
    await db.$transaction([
      db.projectImage.deleteMany({ where: { projectId: p.id } }),
      db.project.update({ where: { id: p.id }, data: { ...data, verifiedAt: null, verifiedById: null, images: { create: images.map((i, order) => ({ ...i, order })) } } }),
      db.projectMember.update({ where: { projectId_userId: { projectId: p.id, userId: p.ownerId } }, data: { role: data.role } }),
      db.review.deleteMany({ where: { projectId: p.id, status: "PENDING" } }),
    ]);
    await recomputeAll(await projectMemberIds(p.id));
    res.json({ id: p.id });
  });

  r.post("/:id/publish", requireMember, async (req, res) => {
    const p = await own(req);
    if (p.kind === "DEVELOPER" && !p.repoUrl && !p.liveUrl) throw conflict("Add a live demo or repository link before publishing.");
    if (p.kind === "DESIGNER" && (!p.problem || !p.process)) throw conflict("Describe the problem and your process before publishing.");
    await db.project.update({ where: { id: p.id }, data: { status: "PUBLISHED", publishedAt: p.publishedAt ?? new Date() } });
    await recomputeAll(await projectMemberIds(p.id));
    res.json({ ok: true });
  });
  r.post("/:id/unpublish", requireMember, async (req, res) => {
    const p = await own(req);
    await db.project.update({ where: { id: p.id }, data: { status: "DRAFT", pin: null } });
    await recomputeAll(await projectMemberIds(p.id));
    res.json({ ok: true });
  });
  r.delete("/:id", requireMember, async (req, res) => {
    const p = await own(req);
    // Endorsements disappear with the project, so their owners need a new score too.
    const endorsed = await db.endorsement.findMany({ where: { projectId: p.id }, select: { toId: true } });
    const ids = [...(await projectMemberIds(p.id)), ...endorsed.map((e) => e.toId)];
    await db.project.delete({ where: { id: p.id } });
    await recomputeAll(ids);
    res.json({ ok: true });
  });

  r.post("/:id/members", requireMember, async (req, res) => {
    const { username, role } = body(memberSchema, req);
    const p = await own(req);
    const user = await db.user.findUnique({ where: { username } });
    if (!user || user.role !== "STUDENT" || user.suspendedAt || user.visibility === "PRIVATE") throw new ApiError(400, "INVALID", "Check the highlighted fields.", { username: "No public student has this username" });
    sameWorld(req.user!, user);
    if (await db.projectMember.findUnique({ where: { projectId_userId: { projectId: p.id, userId: user.id } } })) throw conflict("This person is already on the project.", { username: "Already on the project" });
    if ((await db.projectMember.count({ where: { projectId: p.id } })) >= 10) throw conflict("A project can have up to 10 people.");
    await db.projectMember.create({ data: { projectId: p.id, userId: user.id, role } });
    res.status(201).json({ ok: true });
  });
  r.post("/:id/accept", requireMember, async (req, res) => {
    const { count } = await db.projectMember.updateMany({ where: { projectId: param(req), userId: req.user!.id, status: "INVITED" }, data: { status: "ACCEPTED" } });
    if (!count) throw notFound("That invite");
    await recomputeScore(req.user!.id);
    res.json({ ok: true });
  });
  /** The owner removes a teammate, or a teammate leaves or declines. */
  r.delete("/:id/members/:username", requireMember, async (req, res) => {
    const m = await db.projectMember.findFirst({ where: { projectId: param(req), user: { username: param(req, "username") } }, include: { project: true } });
    if (!m || (req.user!.id !== m.userId && req.user!.id !== m.project.ownerId)) throw notFound("That teammate");
    if (m.userId === m.project.ownerId) throw conflict("The owner cannot leave. Delete the project instead.");
    const affected = await db.endorsement.findMany({ where: { projectId: m.projectId, OR: [{ fromId: m.userId }, { toId: m.userId }] } });
    await db.$transaction([
      db.endorsement.deleteMany({ where: { id: { in: affected.map((e) => e.id) } } }),
      db.projectMember.delete({ where: { projectId_userId: { projectId: m.projectId, userId: m.userId } } }),
    ]);
    await recomputeAll([m.userId, ...affected.map((e) => e.toId)]);
    res.json({ ok: true });
  });

  r.post("/:id/feedback", requireMember, noDemo, limits.heavy, async (req, res) => {
    const p = await own(req);
    const since = new Date(Date.now() - 86_400_000);
    if ((await db.aiFeedback.count({ where: { project: { ownerId: req.user!.id }, createdAt: { gte: since } } })) >= 5) throw new ApiError(429, "RATE_LIMIT", "You can ask for AI feedback five times a day.");
    const f = await aiFeedback(p);
    const row = await db.aiFeedback.create({ data: { projectId: p.id, model: f.model, content: f.content } });
    res.status(201).json({ model: row.model, content: row.content, createdAt: row.createdAt });
  });
  return r;
}

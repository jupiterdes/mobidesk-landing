import { Router, type Request } from "express";
import QRCode from "qrcode";
import type { Season } from "../generated/client";
import { C } from "../../../shared/brand";
import { tierFor } from "../../../shared/ranks";
import { PLATFORMS, platformById } from "../../../shared/platforms";
import { contactSchema, endorseSchema, tokenSchema } from "../../../shared/schemas";
import { noDemo, randomToken, requireMember, requireUser, sameWorld, sha } from "../lib/auth";
import { badge, playerCard } from "../lib/card";
import { db } from "../lib/db";
import { env, features } from "../lib/env";
import { ApiError, body, conflict, notFound, pageOf, param, queryText } from "../lib/http";
import type { Limits } from "../lib/limits";
import { sendMail, sendMailQuietly } from "../lib/mail";
import { resumePdf } from "../lib/resume";
import { recomputeScore } from "../lib/score";
import { boardEntry, boardPage, currentSeason, type BoardQuery, type BoardRow } from "../lib/season";
import { accountsView, buildProfile, cardInclude, cardOf, showsSection } from "../lib/view";

/** The demo user always sees sample data. Anyone else sees it only on request. */
export const wantsSample = (req: Request) => !!req.user?.isSample || (features.demo && req.query.sample === "1");

export function publicRoutes(limits: Limits) {
  const r = Router();
  r.get("/health", async (_req, res) => {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([db.$queryRaw`SELECT 1`, new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), 3000); })]);
      res.json({ status: "ok", database: "up" });
    } catch {
      res.status(503).json({ status: "unavailable", database: "down" });
    } finally {
      clearTimeout(timer);
    }
  });
  r.get("/config", async (_req, res) => {
    const s = await currentSeason();
    res.json({ features, season: { name: s.name, slug: s.slug, endsAt: s.endsAt } });
  });

  const profile = async (req: Request) => {
    const p = await buildProfile(param(req, "username"), req.user);
    if (!p) throw notFound("That profile");
    return p;
  };
  r.get("/u/:username", async (req, res) => void res.json(await profile(req)));
  r.get("/u/:username/card.png", limits.heavy, async (req, res) => {
    const shape = req.query.shape === "portrait" ? "portrait" : req.query.shape === "og" ? "og" : "landscape";
    const png = await playerCard(await profile(req), shape);
    if (req.query.download) res.attachment(`rankerrrz-${param(req, "username")}-${shape}.png`);
    res.set("Cache-Control", "private, max-age=60").type("png").send(png);
  });
  r.get("/u/:username/qr.svg", async (req, res) => {
    const p = await profile(req);
    const svg = await QRCode.toString(`${env.APP_URL}/u/${p.user.username}`, { type: "svg", margin: 2, color: { dark: C.void, light: C.star } });
    if (req.query.download) res.attachment(`rankerrrz-${p.user.username}-qr.svg`);
    res.type("svg").send(svg);
  });
  r.get("/badge/:username.svg", limits.heavy, async (req, res) => {
    const p = await buildProfile(param(req, "username"));
    if (!p) throw notFound("That profile");
    res.set({ "Cache-Control": "public, max-age=3600", "Cross-Origin-Resource-Policy": "cross-origin" }).type("svg").send(badge(p));
  });
  r.get("/resume.pdf", requireMember, limits.heavy, async (req, res) => {
    const me = req.user!;
    const p = (await buildProfile(me.username!, me))!;
    // The owner's own resume lists the college even when the profile hides it.
    p.user.college = (me.collegeId && (await db.college.findUnique({ where: { id: me.collegeId } }))?.name) || null;
    const pdf = await resumePdf(p, me);
    res.attachment(`${me.username}-resume.pdf`).type("pdf").set("Cache-Control", "no-store").send(pdf);
  });

  r.post("/u/:username/endorse", requireMember, async (req, res) => {
    const { skillId } = body(endorseSchema, req);
    const to = await db.user.findUnique({ where: { username: param(req, "username") }, include: { skills: true } });
    if (!to) throw notFound("That profile");
    if (to.id === req.user!.id) throw conflict("You cannot endorse yourself.");
    sameWorld(req.user!, to);
    if (!to.skills.some((s) => s.skillId === skillId)) throw notFound("That skill");
    const project = await db.project.findFirst({ where: { status: "PUBLISHED", hiddenAt: null, AND: [to.id, req.user!.id].map((userId) => ({ members: { some: { userId, status: "ACCEPTED" as const } } })) } });
    if (!project) throw new ApiError(403, "FORBIDDEN", "Only teammates on a shared, published project can endorse skills.");
    await db.endorsement.upsert({ where: { fromId_toId_skillId: { fromId: req.user!.id, toId: to.id, skillId } }, create: { fromId: req.user!.id, toId: to.id, skillId, projectId: project.id }, update: {} });
    await recomputeScore(to.id);
    res.status(201).json({ ok: true });
  });
  r.delete("/u/:username/endorse/:skillId", requireMember, async (req, res) => {
    const to = await db.user.findUnique({ where: { username: param(req, "username") } });
    if (!to) throw notFound("That profile");
    await db.endorsement.deleteMany({ where: { fromId: req.user!.id, toId: to.id, skillId: param(req, "skillId") } });
    await recomputeScore(to.id);
    res.json({ ok: true });
  });

  const rows = async (list: BoardRow[], season: Season) => {
    const users = new Map((await db.user.findMany({ where: { id: { in: list.map((l) => l.userId) } }, include: { ...cardInclude, accounts: true } })).map((u) => [u.id, u]));
    return list.map((l) => {
      const u = users.get(l.userId)!;
      const accounts = u.showAccounts && showsSection(u, "accounts") ? accountsView(u.accounts, season).filter((a) => a.current) : [];
      return { ...cardOf(u), rank: l.rank, score: l.score, delta: l.previous === null ? null : l.score - l.previous, tier: tierFor(l.score), accounts: accounts.map(({ provider, value, points }) => ({ provider, value, points })) };
    });
  };
  r.get("/leaderboard/:track", async (req, res) => {
    const t = param(req, "track");
    if (t !== "developers" && t !== "designers") throw notFound("That leaderboard");
    const slug = queryText(req, "season");
    const season = slug ? await db.season.findUnique({ where: { slug } }) : await currentSeason();
    if (!season) throw notFound("That season");
    const batch = Number.parseInt(queryText(req, "batch") ?? "", 10);
    const q: BoardQuery = {
      track: t === "developers" ? "DEVELOPER" : "DESIGNER", sample: wantsSample(req), season,
      college: queryText(req, "college"), batch: batch > 1900 && batch < 2100 ? batch : undefined, skill: queryText(req, "skill"),
      sort: req.query.sort === "improved" ? "improved" : "score",
      platform: platformById(queryText(req, "platform") ?? "")?.id, find: queryText(req, "q")?.trim().slice(0, 60) || undefined,
    };
    const page = pageOf(req);
    const size = 25;
    const list = await boardPage(q, page, size);
    const mine = req.user && req.user.track === q.track ? await boardEntry(q, req.user.id) : null;
    res.json({ sample: q.sample, season: { name: season.name, slug: season.slug, closed: !!season.closedAt }, page, size, total: list[0]?.found ?? 0, rows: await rows(list, season), me: mine ? (await rows([mine], season))[0]! : null });
  });
  r.get("/filters", async (req, res) => {
    const isSample = wantsSample(req);
    const track = req.query.track === "designers" ? ("DESIGNER" as const) : ("DEVELOPER" as const);
    const on = { isSample, track, visibility: "PUBLIC" as const, onboardedAt: { not: null }, suspendedAt: null };
    const [colleges, batches, skills, seasons, platforms] = await Promise.all([
      db.college.findMany({ where: { users: { some: { ...on, showCollege: true } } }, orderBy: { name: "asc" }, select: { name: true, slug: true } }),
      db.user.findMany({ where: { ...on, batch: { not: null } }, distinct: ["batch"], orderBy: { batch: "asc" }, select: { batch: true } }),
      db.skill.findMany({ where: { users: { some: { user: on } } }, orderBy: { name: "asc" }, select: { name: true, slug: true } }),
      db.season.findMany({ where: { scores: { some: { user: { isSample } } } }, orderBy: { startsAt: "desc" }, select: { name: true, slug: true } }),
      db.connectedAccount.groupBy({ by: ["provider"], where: { user: { ...on, showAccounts: true } }, _count: true }),
    ]);
    res.json({ colleges, batches: batches.map((b) => b.batch!), skills, seasons, platforms: PLATFORMS.filter((p) => p.tracks.includes(track) && platforms.some((x) => x.provider === p.id)).map((p) => p.id) });
  });
  r.get("/colleges", requireUser, async (req, res) => {
    const q = queryText(req, "q");
    res.json(q ? (await db.college.findMany({ where: { isSample: req.user!.isSample, name: { contains: q, mode: "insensitive" } }, take: 8, orderBy: { name: "asc" } })).map((c) => c.name) : []);
  });

  // Recruiter view: opted-in people and their verified work only.
  r.get("/recruiters", async (req, res) => {
    const skill = queryText(req, "skill");
    const track = req.query.track === "developers" ? ("DEVELOPER" as const) : req.query.track === "designers" ? ("DESIGNER" as const) : undefined;
    const verified = { verifiedAt: { not: null } };
    const project = { ...verified, status: "PUBLISHED" as const, hiddenAt: null };
    const where = {
      openToRecruiters: true, visibility: "PUBLIC" as const, suspendedAt: null, onboardedAt: { not: null }, role: "STUDENT" as const, isSample: wantsSample(req), track,
      ...(skill && { skills: { some: { skill: { slug: skill } } } }),
      OR: [{ projects: { some: project } }, { achievements: { some: verified } }],
    };
    const page = pageOf(req);
    const [total, users, season] = await Promise.all([
      db.user.count({ where }),
      db.user.findMany({
        where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * 12, take: 12,
        include: { ...cardInclude, projects: { where: project, include: { verifiedBy: { select: { name: true } } } }, achievements: { where: verified, include: { verifiedBy: { select: { name: true } } } }, skills: { orderBy: { level: "desc" }, include: { skill: true }, take: 5 } },
      }),
      currentSeason(),
    ]);
    const scores = new Map((await db.seasonScore.findMany({ where: { seasonId: season.id, userId: { in: users.map((u) => u.id) } } })).map((s) => [s.userId, s.score]));
    const by = (v: { name: string } | null) => v?.name ?? "A former mentor";
    res.json({
      page, size: 12, total, sample: where.isSample,
      people: users.map((u) => ({
        ...cardOf(u), tier: tierFor(scores.get(u.id) ?? 0), score: scores.get(u.id) ?? 0,
        skills: showsSection(u, "skills") ? u.skills.map((s) => s.skill.name) : [],
        projects: showsSection(u, "projects") ? u.projects.map((p) => ({ id: p.id, title: p.title, summary: p.summary, verified: { at: p.verifiedAt!, by: by(p.verifiedBy) } })) : [],
        achievements: showsSection(u, "achievements") ? u.achievements.map((a) => ({ id: a.id, title: a.title, issuer: a.issuer, verified: { at: a.verifiedAt!, by: by(a.verifiedBy) } })) : [],
      })).filter((u) => u.projects.length || u.achievements.length),
    });
  });
  const reachable = { openToRecruiters: true, visibility: "PUBLIC" as const, suspendedAt: null, isSample: false };
  r.post("/recruiters/:username/contact", noDemo, limits.contact, async (req, res) => {
    const input = body(contactSchema, req);
    const to = await db.user.findUnique({ where: { username: param(req, "username") } });
    if (to?.isSample) throw new ApiError(403, "SAMPLE", "This is a sample profile, so there is nobody to contact.");
    if (!to || !(await db.user.count({ where: { id: to.id, ...reachable } }))) throw notFound("That profile");
    const token = randomToken();
    const row = await db.contactRequest.create({ data: { ...input, toId: to.id, confirmHash: sha(token), expiresAt: new Date(Date.now() + 86_400_000) } });
    try {
      await sendMail({ to: input.email, subject: "Confirm your message", lines: [`Hi ${input.name},`, `Confirm your email to send your message to ${to.name}. The link expires in 24 hours. If you did not write a message, ignore this email.`], action: { label: "Confirm and send", path: `/recruiters/confirm?token=${token}` } });
    } catch {
      await db.contactRequest.delete({ where: { id: row.id } });
      throw new ApiError(502, "MAIL", "The confirmation email could not be sent. Try again later.");
    }
    res.status(202).json({ ok: true });
  });
  r.post("/recruiter-confirm", limits.auth, async (req, res) => {
    const { token } = body(tokenSchema, req);
    const row = await db.contactRequest.findFirst({ where: { confirmHash: sha(token), expiresAt: { gt: new Date() }, to: reachable }, include: { to: true } });
    const claimed = row && (await db.contactRequest.updateMany({ where: { id: row.id, confirmHash: sha(token) }, data: { status: "DELIVERED", confirmHash: null } })).count;
    if (!claimed) throw new ApiError(400, "TOKEN", "This link has expired, or the student no longer accepts messages.");
    sendMailQuietly({ to: row.to.email, replyTo: row.email, subject: `${row.name} from ${row.company} wants to talk`, lines: [`${row.name} (${row.company}) found your verified work and sent this message:`, row.message, `Reply to this email to answer ${row.email}. Your address stays private until you reply.`], action: { label: "Open your dashboard", path: "/dashboard" } });
    res.json({ to: row.to.name });
  });
  return r;
}

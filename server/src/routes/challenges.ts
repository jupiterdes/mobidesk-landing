import { Router, type Request } from "express";
import { challengeSchema, entrySchema, winnersSchema } from "../../../shared/schemas";
import { audit, requireMember, requireRole } from "../lib/auth";
import { db } from "../lib/db";
import { body, conflict, forbidden, notFound, param } from "../lib/http";
import { recomputeAll, recomputeScore } from "../lib/score";
import { assertOwned } from "../lib/upload";
import { cardInclude, cardOf } from "../lib/view";
import { wantsSample } from "./public";

const phase = (c: { startsAt: Date; endsAt: Date }) => (c.startsAt > new Date() ? "upcoming" : c.endsAt > new Date() ? "open" : "closed");
export function challengeRoutes() {
  const r = Router();
  const visible = (req: Request) => ({ isSample: wantsSample(req), suspendedAt: null, visibility: "PUBLIC" as const });
  const isStaff = (req: Request) => !!req.user && !req.user.isDemo && req.user.role !== "STUDENT";
  const load = async (req: Request) => {
    const c = await db.challenge.findUnique({ where: { id: param(req) } });
    if (!c || (c.isSample && !wantsSample(req)) || (c.startsAt > new Date() && !isStaff(req))) throw notFound("That challenge");
    return c;
  };

  r.get("/", async (req, res) => {
    const list = await db.challenge.findMany({
      where: { ...(!wantsSample(req) && { isSample: false }), ...(!isStaff(req) && { startsAt: { lte: new Date() } }) }, orderBy: [{ endsAt: "desc" }, { kind: "asc" }], take: 40,
      include: { _count: { select: { entries: { where: { user: visible(req) } } } }, entries: { where: { placement: { not: null }, user: visible(req) }, orderBy: { placement: "asc" }, include: { user: { include: cardInclude } } } },
    });
    res.json({ sample: wantsSample(req), challenges: list.map((c) => ({ id: c.id, kind: c.kind, title: c.title, brief: c.brief, startsAt: c.startsAt, endsAt: c.endsAt, phase: phase(c), entries: c._count.entries, winners: c.entries.map((e) => ({ place: e.placement!, title: e.title, user: cardOf(e.user) })) })) });
  });
  r.get("/:id", async (req, res) => {
    await load(req);
    const c = await db.challenge.findUniqueOrThrow({
      where: { id: param(req) },
      include: { createdBy: { select: { name: true } }, entries: { where: { OR: [{ user: visible(req) }, { userId: req.user?.id ?? "" }] }, orderBy: [{ placement: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }], include: { image: true, user: { include: cardInclude }, pickedBy: { select: { name: true } } } } },
    });
    res.json({
      id: c.id, kind: c.kind, title: c.title, brief: c.brief, requirements: c.requirements, startsAt: c.startsAt, endsAt: c.endsAt, phase: phase(c), setBy: c.createdBy?.name ?? null, sample: wantsSample(req),
      entries: c.entries.map((e) => ({ id: e.id, title: e.title, url: e.url, notes: e.notes, imageId: e.imageId, image: e.image?.url ?? null, user: cardOf(e.user), mine: e.userId === req.user?.id, placement: e.placement, picked: e.pickedAt ? { by: e.pickedBy?.name ?? "A former mentor", at: e.pickedAt } : null })),
    });
  });

  r.put("/:id/entry", requireMember, async (req, res) => {
    const data = body(entrySchema, req);
    const c = await load(req);
    if (req.user!.role !== "STUDENT" || (c.isSample && !req.user!.isSample)) throw forbidden("Challenges are for students.");
    if (phase(c) !== "open") throw conflict("This challenge is not accepting entries.");
    await assertOwned(req.user!.id, [data.imageId]);
    const key = { challengeId: c.id, userId: req.user!.id };
    await db.challengeEntry.upsert({ where: { challengeId_userId: key }, create: { ...key, ...data }, update: data });
    await recomputeScore(req.user!.id);
    res.json({ ok: true });
  });
  r.delete("/:id/entry", requireMember, async (req, res) => {
    const c = await load(req);
    if (phase(c) !== "open") throw conflict("Entries are locked once a challenge ends.");
    await db.challengeEntry.deleteMany({ where: { challengeId: c.id, userId: req.user!.id } });
    await recomputeScore(req.user!.id);
    res.json({ ok: true });
  });

  const staff = requireRole("MENTOR", "ADMIN");
  r.post("/", staff, async (req, res) => {
    const input = body(challengeSchema, req);
    const c = await db.challenge.create({ data: { ...input, startsAt: new Date(input.startsAt), endsAt: new Date(new Date(input.endsAt).getTime() + 86_400_000 - 1), createdById: req.user!.id } });
    await audit(req.user!.id, "challenge.create", c.id, c.title);
    res.status(201).json({ id: c.id });
  });
  r.put("/:id/winners", staff, async (req, res) => {
    const { winners } = body(winnersSchema, req);
    const c = await load(req);
    const entries = await db.challengeEntry.findMany({ where: { challengeId: c.id, user: { isSample: false } } });
    if (phase(c) !== "closed") throw conflict("Pick winners after the challenge ends.");
    if (winners.some((w) => !entries.some((e) => e.id === w.entryId))) throw notFound("That entry");
    const pickedAt = new Date();
    await db.$transaction([
      db.challengeEntry.updateMany({ where: { id: { in: entries.map((e) => e.id) } }, data: { placement: null, pickedAt: null, pickedById: null } }),
      ...winners.map((w) => db.challengeEntry.update({ where: { id: w.entryId }, data: { placement: w.place, pickedAt, pickedById: req.user!.id } })),
    ]);
    await recomputeAll(entries.map((e) => e.userId));
    await audit(req.user!.id, "challenge.winners", c.id, c.title);
    res.json({ ok: true });
  });
  r.delete("/:id", requireRole("ADMIN"), async (req, res) => {
    const c = await load(req);
    const entries = await db.challengeEntry.findMany({ where: { challengeId: c.id }, select: { userId: true } });
    await db.challenge.delete({ where: { id: c.id } });
    await recomputeAll(entries.map((e) => e.userId));
    await audit(req.user!.id, "challenge.delete", c.id, c.title);
    res.json({ ok: true });
  });
  return r;
}

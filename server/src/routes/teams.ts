import { Router, type Request } from "express";
import type { Prisma } from "../generated/client";
import { applySchema, inviteSchema, teamSchema } from "../../../shared/schemas";
import { requireMember, sameWorld } from "../lib/auth";
import { db } from "../lib/db";
import { ApiError, body, conflict, forbidden, notFound, pageOf, param, queryText } from "../lib/http";
import { cardInclude, cardOf } from "../lib/view";
import { wantsSample } from "./public";

const include = {
  owner: { include: cardInclude },
  slots: { orderBy: { order: "asc" }, include: { user: { include: cardInclude } } },
} satisfies Prisma.TeamInclude;
type FullTeam = Prisma.TeamGetPayload<{ include: typeof include }>;
const view = (t: FullTeam, me?: string) => ({
  id: t.id, name: t.name, pitch: t.pitch, goal: t.goal, status: t.status, createdAt: t.createdAt, owner: cardOf(t.owner), isOwner: t.ownerId === me, isMember: t.slots.some((s) => !!me && s.userId === me),
  slots: t.slots.map((s) => ({ id: s.id, role: s.role, skill: s.skill, user: s.user && cardOf(s.user), isOwner: s.userId === t.ownerId })),
});

export function teamRoutes() {
  const r = Router();
  const load = async (req: Request) => {
    const t = await db.team.findFirst({ where: { id: param(req), owner: { suspendedAt: null } }, include });
    if (!t) throw notFound("That team");
    return t;
  };
  const owned = async (req: Request) => {
    const t = await load(req);
    if (t.ownerId !== req.user!.id) throw forbidden("Only the team owner can do this.");
    return t;
  };

  r.get("/", async (req, res) => {
    const q = queryText(req, "q");
    const like = q ? { contains: q, mode: "insensitive" as const } : undefined;
    const where: Prisma.TeamWhereInput = {
      status: "OPEN", owner: { isSample: wantsSample(req), suspendedAt: null }, slots: { some: { userId: null, ...(like && { OR: [{ role: like }, { skill: like }] }) } },
    };
    const page = pageOf(req);
    const [total, teams] = await Promise.all([db.team.count({ where }), db.team.findMany({ where, include, orderBy: { createdAt: "desc" }, skip: (page - 1) * 12, take: 12 })]);
    res.json({ total, page, size: 12, sample: wantsSample(req), teams: teams.map((t) => view(t, req.user?.id)) });
  });
  r.post("/", requireMember, async (req, res) => {
    const { slots, myRole, ...data } = body(teamSchema, req);
    if (req.user!.role !== "STUDENT") throw forbidden("Teams are for students.");
    if ((await db.team.count({ where: { ownerId: req.user!.id } })) >= 10) throw conflict("You can own up to 10 teams.");
    const t = await db.team.create({ data: { ...data, ownerId: req.user!.id, slots: { create: [{ role: myRole, order: 0, userId: req.user!.id }, ...slots.map((s, i) => ({ ...s, order: i + 1 }))] } } });
    res.status(201).json({ id: t.id });
  });
  r.get("/:id", async (req, res) => {
    const t = await load(req);
    const me = req.user?.id;
    const requests = me ? await db.teamRequest.findMany({ where: { teamId: t.id, status: "PENDING", ...(t.ownerId === me ? {} : { userId: me }) }, include: { user: { include: cardInclude } }, orderBy: { createdAt: "asc" } }) : [];
    res.json({ ...view(t, me), requests: requests.map((q) => ({ id: q.id, kind: q.kind, slotId: q.slotId, message: q.message, user: cardOf(q.user), mine: q.userId === me })) });
  });

  const openSlot = (t: FullTeam, slotId: string) => {
    const slot = t.slots.find((s) => s.id === slotId);
    if (!slot) throw notFound("That role");
    if (t.status !== "OPEN" || slot.userId) throw conflict("This role is no longer open.");
  };
  const noDuplicate = async (t: FullTeam, userId: string) => {
    if (t.slots.some((s) => s.userId === userId)) throw conflict("Already on this team.");
    if (await db.teamRequest.findFirst({ where: { teamId: t.id, userId, status: "PENDING" } })) throw conflict("There is already a pending request for this team.");
  };
  r.post("/:id/apply", requireMember, async (req, res) => {
    const { slotId, message } = body(applySchema, req);
    const t = await load(req);
    if (req.user!.role !== "STUDENT") throw forbidden("Teams are for students.");
    sameWorld(req.user!, t.owner);
    openSlot(t, slotId);
    await noDuplicate(t, req.user!.id);
    await db.teamRequest.create({ data: { kind: "APPLICATION", teamId: t.id, slotId, userId: req.user!.id, message } });
    res.status(201).json({ ok: true });
  });
  r.post("/:id/invite", requireMember, async (req, res) => {
    const { slotId, message, username } = body(inviteSchema, req);
    const t = await owned(req);
    const user = await db.user.findUnique({ where: { username } });
    if (!user || user.role !== "STUDENT" || user.suspendedAt || user.visibility === "PRIVATE") throw new ApiError(400, "INVALID", "Check the highlighted fields.", { username: "No public student has this username" });
    sameWorld(req.user!, user);
    openSlot(t, slotId);
    await noDuplicate(t, user.id);
    await db.teamRequest.create({ data: { kind: "INVITE", teamId: t.id, slotId, userId: user.id, message } });
    res.status(201).json({ ok: true });
  });

  r.post("/requests/:id/:answer", requireMember, async (req, res) => {
    const answer = param(req, "answer");
    if (!["accept", "decline", "cancel"].includes(answer)) throw notFound("That action");
    const q = await db.teamRequest.findUnique({ where: { id: param(req) }, include: { team: true } });
    // Invites are answered by the person, applications by the owner. The other side can cancel.
    const answers = q && (q.kind === "INVITE" ? q.userId : q.team.ownerId);
    const cancels = q && (q.kind === "INVITE" ? q.team.ownerId : q.userId);
    if (!q || (answer === "cancel" ? cancels : answers) !== req.user!.id) throw notFound("That request");
    await db.$transaction(async (tx) => {
      // One answer at a time per team. Otherwise two answers for one role can deadlock.
      const [team] = await tx.$queryRaw<{ status: string }[]>`SELECT status::text FROM "Team" WHERE id = ${q.teamId} FOR UPDATE`;
      const status = answer === "accept" ? "ACCEPTED" : answer === "decline" ? "DECLINED" : "CANCELLED";
      if (!(await tx.teamRequest.updateMany({ where: { id: q.id, status: "PENDING" }, data: { status } })).count) throw conflict("This request was already answered.");
      if (answer !== "accept") return;
      if (team?.status !== "OPEN") throw conflict("This team is closed.");
      if (!(await tx.teamSlot.updateMany({ where: { id: q.slotId, userId: null }, data: { userId: q.userId } })).count) throw conflict("This role was just filled.");
      await tx.teamRequest.updateMany({ where: { slotId: q.slotId, status: "PENDING" }, data: { status: "DECLINED" } });
    });
    res.json({ ok: true });
  });

  r.post("/:id/slots/:slotId/clear", requireMember, async (req, res) => {
    const t = await load(req);
    const slot = t.slots.find((s) => s.id === param(req, "slotId"));
    if (!slot?.userId || (t.ownerId !== req.user!.id && slot.userId !== req.user!.id)) throw notFound("That role");
    if (slot.userId === t.ownerId) throw conflict("The owner cannot leave. Delete the team instead.");
    await db.teamSlot.update({ where: { id: slot.id }, data: { userId: null } });
    res.json({ ok: true });
  });
  r.post("/:id/status/:status", requireMember, async (req, res) => {
    const status = param(req, "status");
    if (status !== "OPEN" && status !== "CLOSED") throw notFound("That status");
    await db.team.update({ where: { id: (await owned(req)).id }, data: { status } });
    res.json({ ok: true });
  });
  r.delete("/:id", requireMember, async (req, res) => {
    await db.team.delete({ where: { id: (await owned(req)).id } });
    res.json({ ok: true });
  });
  return r;
}

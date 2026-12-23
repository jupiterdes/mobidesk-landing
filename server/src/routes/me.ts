import { unlink } from "node:fs/promises";
import { Router, type Request } from "express";
import type { z } from "zod";
import type { User } from "../generated/client";
import { achievementSchema, onboardingSchema, privacySchema, profileSchema, reviewRequestSchema } from "../../../shared/schemas";
import { noDemo, requireMember, requireUser } from "../lib/auth";
import { db } from "../lib/db";
import { ApiError, body, conflict, notFound, param } from "../lib/http";
import type { Limits } from "../lib/limits";
import { explainScore, recomputeScore } from "../lib/score";
import { platformById } from "../../../shared/platforms";
import { currentSeason } from "../lib/season";
import { slugify } from "../lib/slug";
import { assertOwned, localFile, receiveImage, storeImage } from "../lib/upload";
import { accountsView, cardInclude, cardOf, projectInclude, projectView, sectionsOf, standing } from "../lib/view";

const RESERVED = new Set(["admin", "administrator", "mentor", "rankerrrz", "support", "demo", "api", "www"]);

async function saveSkills(user: User, skills: NonNullable<z.output<typeof profileSchema>["skills"]>, track: User["track"]) {
  const rows: { userId: string; skillId: string; level: number; order: number }[] = [];
  for (const [order, s] of skills.entries()) {
    const slug = slugify(s.name);
    if (!slug) throw new ApiError(400, "INVALID", "Check the highlighted fields.", { skills: "Skill names need letters or numbers" });
    const skill = await db.skill.upsert({ where: { slug }, create: { slug, name: s.name, track }, update: {} });
    rows.push({ userId: user.id, skillId: skill.id, level: s.level, order });
  }
  if (new Set(rows.map((r) => r.skillId)).size !== rows.length) throw new ApiError(400, "INVALID", "Check the highlighted fields.", { skills: "Each skill can appear once" });
  await db.$transaction([
    db.userSkill.deleteMany({ where: { userId: user.id } }),
    db.userSkill.createMany({ data: rows }),
    // An endorsement only counts while the skill is on the profile.
    db.endorsement.deleteMany({ where: { toId: user.id, skillId: { notIn: rows.map((r) => r.skillId) } } }),
  ]);
}
async function collegeId(name: string, isSample: boolean) {
  const slug = (isSample ? "sample-" : "") + (slugify(name) || "college");
  return (await db.college.upsert({ where: { slug }, create: { slug, name, isSample }, update: {} })).id;
}
async function freeUsername(username: string, userId: string) {
  const taken = await db.user.findUnique({ where: { username } });
  if (RESERVED.has(username) || (taken && taken.id !== userId)) throw conflict("That username is taken.", { username: "That username is taken" });
}

export function meRoutes(limits: Limits) {
  const r = Router();
  r.use(requireUser);

  r.get("/settings", async (req, res) => {
    const u = await db.user.findUniqueOrThrow({ where: { id: req.user!.id }, include: { ...cardInclude, skills: { orderBy: { order: "asc" }, include: { skill: true } } } });
    res.json({
      ...cardOf(u), username: u.username ?? "", email: u.email, bio: u.bio, course: u.course, college: u.college?.name ?? "", banner: u.banner, avatarId: u.avatarId, visibility: u.visibility,
      showCollege: u.showCollege, showAccounts: u.showAccounts, openToRecruiters: u.openToRecruiters, leftBoards: u.leftBoards, sections: sectionsOf(u),
      skills: u.skills.map((s) => ({ name: s.skill.name, level: s.level })), isDemo: u.isDemo,
    });
  });

  r.post("/onboarding", noDemo, async (req, res) => {
    const { college, skills, ...input } = body(onboardingSchema, req);
    if (req.user!.onboardedAt) throw conflict("Your profile is already set up.");
    await freeUsername(input.username, req.user!.id);
    await saveSkills(req.user!, skills, input.track);
    await db.user.update({ where: { id: req.user!.id }, data: { ...input, collegeId: await collegeId(college, false), onboardedAt: new Date() } });
    await recomputeScore(req.user!.id);
    res.json({ ok: true });
  });
  r.patch("/profile", requireMember, async (req, res) => {
    const { college, skills, ...input } = body(profileSchema, req);
    const u = req.user!;
    if (u.isDemo && ((input.username && input.username !== u.username) || (input.name && input.name !== u.name))) throw new ApiError(403, "DEMO", "The demo account's name and username are fixed.");
    if (input.username) await freeUsername(input.username, u.id);
    await assertOwned(u.id, [input.avatarId]);
    if (skills) await saveSkills(u, skills, input.track ?? u.track);
    await db.user.update({ where: { id: u.id }, data: { ...input, ...(college && { collegeId: await collegeId(college, u.isSample) }) } });
    await recomputeScore(u.id);
    res.json({ ok: true });
  });
  r.patch("/privacy", requireMember, async (req, res) => {
    await db.user.update({ where: { id: req.user!.id }, data: body(privacySchema, req) });
    res.json({ ok: true });
  });

  r.post("/uploads", requireMember, noDemo, limits.heavy, receiveImage, async (req, res) => {
    if (!req.file) throw new ApiError(400, "UPLOAD", "Choose an image to upload.");
    const u = await storeImage(req.user!.id, req.file.buffer, req.query.use === "avatar");
    res.status(201).json({ id: u.id, url: u.url, width: u.width, height: u.height });
  });
  r.delete("/uploads/:id", requireMember, noDemo, async (req, res) => {
    const u = await db.upload.findFirst({ where: { id: param(req), ownerId: req.user!.id } });
    if (!u) throw notFound("That image");
    await db.upload.delete({ where: { id: u.id } });
    const path = localFile(u.url);
    if (path) await unlink(path).catch(() => undefined);
    res.json({ ok: true });
  });

  r.get("/accounts", requireMember, async (req, res) => {
    const userId = req.user!.id;
    const [accounts, reviews, season] = await Promise.all([
      db.connectedAccount.findMany({ where: { userId } }),
      db.review.findMany({ where: { userId, kind: "ACCOUNT" }, orderBy: { createdAt: "desc" } }),
      currentSeason(),
    ]);
    // Only the newest answer for each platform matters, and an approval already shows as an account.
    const latest = reviews.filter((v, i) => reviews.findIndex((x) => x.provider === v.provider) === i && v.status !== "APPROVED");
    res.json({
      track: req.user!.track, isDemo: req.user!.isDemo, accounts: accountsView(accounts, season),
      reviews: latest.map((v) => ({ provider: v.provider!, handle: v.handle!, claim: v.claim!, code: v.code!, status: v.status, feedback: v.feedback })),
    });
  });
  r.get("/score", requireMember, async (req, res) => void res.json({ ...(await explainScore(req.user!.id)), standing: await standing(req.user!) }));

  r.get("/dashboard", requireMember, async (req, res) => {
    const id = req.user!.id;
    const who = { include: cardInclude };
    const [st, projects, achievements, reviews, contacts, projectInvites, teamInvites, applications, teams, score] = await Promise.all([
      standing(req.user!),
      db.project.findMany({ where: { members: { some: { userId: id, status: "ACCEPTED" } } }, include: { ...projectInclude, reviews: { where: { status: "PENDING" }, select: { id: true } } }, orderBy: { updatedAt: "desc" } }),
      db.achievement.findMany({ where: { userId: id }, include: { verifiedBy: { select: { name: true } }, reviews: { where: { status: "PENDING" }, select: { id: true } } }, orderBy: { date: "desc" } }),
      db.review.findMany({ where: { userId: id }, include: { reviewer: { select: { name: true } }, project: { select: { title: true } }, achievement: { select: { title: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
      db.contactRequest.findMany({ where: { toId: id, status: "DELIVERED" }, orderBy: { createdAt: "desc" }, take: 20 }),
      db.projectMember.findMany({ where: { userId: id, status: "INVITED" }, include: { project: { include: { owner: who } } } }),
      db.teamRequest.findMany({ where: { userId: id, status: "PENDING", kind: "INVITE" }, include: { team: { include: { owner: who } }, slot: true } }),
      db.teamRequest.findMany({ where: { status: "PENDING", kind: "APPLICATION", team: { ownerId: id } }, include: { team: true, slot: true, user: who } }),
      db.team.findMany({ where: { slots: { some: { userId: id } } }, include: { slots: true }, orderBy: { createdAt: "desc" } }),
      explainScore(id),
    ]);
    res.json({
      standing: st,
      projects: projects.map((p) => ({ ...projectView(p, id), pending: p.reviews.length > 0 })),
      achievements: achievements.map((a) => ({ id: a.id, title: a.title, issuer: a.issuer, date: a.date, description: a.description, evidenceUrl: a.evidenceUrl, pending: a.reviews.length > 0, verified: a.verifiedAt ? { at: a.verifiedAt, by: a.verifiedBy?.name ?? "A former mentor" } : null })),
      reviews: reviews.map((v) => ({ id: v.id, kind: v.kind, status: v.status, title: v.project?.title ?? v.achievement?.title ?? (v.provider ? `${platformById(v.provider)!.name}: ${v.handle}` : (v.portfolioUrl ?? "Portfolio")), score: v.score, feedback: v.feedback, reviewer: v.reviewer?.name ?? null, createdAt: v.createdAt, decidedAt: v.decidedAt })),
      contacts: contacts.map((c) => ({ id: c.id, name: c.name, company: c.company, email: c.email, message: c.message, createdAt: c.createdAt })),
      projectInvites: projectInvites.map((m) => ({ projectId: m.projectId, title: m.project.title, role: m.role, from: cardOf(m.project.owner) })),
      teamInvites: teamInvites.map((t) => ({ id: t.id, teamId: t.teamId, team: t.team.name, role: t.slot.role, message: t.message, from: cardOf(t.team.owner) })),
      applications: applications.map((t) => ({ id: t.id, teamId: t.teamId, team: t.team.name, role: t.slot.role, message: t.message, from: cardOf(t.user) })),
      teams: teams.map((t) => ({ id: t.id, name: t.name, filled: t.slots.filter((s) => s.userId).length, size: t.slots.length, isOwner: t.ownerId === id })),
      nextSteps: score.rules.filter((x) => x.remaining > 0).sort((a, b) => Number(a.earned > 0) - Number(b.earned > 0)).slice(0, 3).map((x) => ({ text: x.improve, points: x.points, remaining: x.remaining, href: x.href })),
    });
  });
  r.delete("/contacts/:id", requireMember, async (req, res) => {
    await db.contactRequest.deleteMany({ where: { id: param(req), toId: req.user!.id } });
    res.json({ ok: true });
  });

  const ownAchievement = async (req: Request) => {
    const a = await db.achievement.findFirst({ where: { id: param(req), userId: req.user!.id } });
    if (!a) throw notFound("That achievement");
    return a;
  };
  r.post("/achievements", requireMember, async (req, res) => {
    const input = body(achievementSchema, req);
    if ((await db.achievement.count({ where: { userId: req.user!.id } })) >= 50) throw conflict("You can list up to 50 achievements.");
    res.status(201).json({ id: (await db.achievement.create({ data: { ...input, date: new Date(input.date), userId: req.user!.id } })).id });
  });
  r.put("/achievements/:id", requireMember, async (req, res) => {
    const input = body(achievementSchema, req);
    const a = await ownAchievement(req);
    // A mentor approved the old wording, so the new wording starts unverified.
    await db.$transaction([
      db.achievement.update({ where: { id: a.id }, data: { ...input, date: new Date(input.date), verifiedAt: null, verifiedById: null } }),
      db.review.deleteMany({ where: { achievementId: a.id, status: "PENDING" } }),
    ]);
    await recomputeScore(req.user!.id);
    res.json({ ok: true });
  });
  r.delete("/achievements/:id", requireMember, async (req, res) => {
    await db.achievement.delete({ where: { id: (await ownAchievement(req)).id } });
    await recomputeScore(req.user!.id);
    res.json({ ok: true });
  });

  r.post("/reviews", requireMember, async (req, res) => {
    const input = body(reviewRequestSchema, req);
    const userId = req.user!.id;
    if (req.user!.role !== "STUDENT") throw new ApiError(403, "FORBIDDEN", "Only student work goes to review.");
    if (input.kind === "PROJECT") {
      const p = await db.project.findFirst({ where: { id: input.id, ownerId: userId } });
      if (!p) throw notFound("That project");
      if (p.status !== "PUBLISHED") throw conflict("Publish the project before asking for a review.");
      if (p.verifiedAt) throw conflict("This project is already verified.");
    } else if (input.kind === "ACHIEVEMENT") {
      const a = await db.achievement.findFirst({ where: { id: input.id, userId } });
      if (!a) throw notFound("That achievement");
      if (a.verifiedAt) throw conflict("This achievement is already verified.");
      if (!a.evidenceUrl) throw conflict("Add an evidence link first, so a mentor can check it.");
    } else if (req.user!.track !== "DESIGNER") throw conflict("Portfolio reviews are for designers.");
    const target = input.kind === "PROJECT" ? { projectId: input.id } : input.kind === "ACHIEVEMENT" ? { achievementId: input.id } : { portfolioUrl: input.url };
    if (await db.review.findFirst({ where: { userId, status: "PENDING", ...(input.kind === "PORTFOLIO" ? { kind: "PORTFOLIO" } : target) } })) throw conflict("This is already waiting for a mentor.");
    await db.review.create({ data: { kind: input.kind, note: input.note, userId, ...target } });
    res.status(201).json({ ok: true });
  });
  return r;
}

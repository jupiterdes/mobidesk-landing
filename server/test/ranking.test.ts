import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyCaps, RULES, seasonFor } from "../../shared/scoring";
import { BANNERS } from "../../shared/banners";
import { LOGOS } from "../../shared/logos";
import { BADGES, badgePhoto } from "../../shared/badges";
import { PLATFORM_MAX, platformById, platformPoints, PLATFORMS } from "../../shared/platforms";
import { levelPhoto, TIERS, tierFor, tierProgress } from "../../shared/ranks";
import { creditsMarkdown } from "../../shared/credits";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "../src/lib/db";
import { ensureChallenges } from "../src/lib/jobs";
import { recomputeScore } from "../src/lib/score";
import { closeSeasons, currentSeason } from "../src/lib/season";
import { app, clearMail, guest, idOf, mail, project, published, staff, student, type Client } from "./helpers";

beforeAll(clearMail);
afterAll(() => db.$disconnect());
const scoreOf = async (c: Client) => (await c.get("/me/score")).body.score as number;
const board = async (path: string, c?: Client) => (await (c ? c.get(path) : request(app).get(`/api${path}`))).body;

describe("rules", () => {
  it("places scores in tiers", () => {
    expect(tierFor(0).id).toBe("stardust");
    for (const t of TIERS) expect(tierFor(t.min).id).toBe(t.id);
    expect(tierProgress(175)).toMatchObject({ percent: 50, toNext: 75 });
    expect(tierProgress(5000).next).toBeNull();
  });
  it("values platforms by level, never above the limit", () => {
    for (const p of PLATFORMS) {
      const points = [0, ...p.levels.map((l) => l[0]), 1e9].map((v) => platformPoints(p, v));
      expect(points).toEqual([...points].sort((a, b) => a - b));
      expect(points.at(-1)).toBe(p.levels.at(-1)![2]);
      expect(points.at(-1)).toBeLessThanOrEqual(PLATFORM_MAX);
    }
    expect(platformPoints(platformById("codeforces")!, 1500)).toBe(110);
    expect(platformPoints(platformById("kaggle")!, 2)).toBe(130);
  });
  it("has a stored photo for every level, badge and banner, and a logo for every platform", () => {
    for (const f of [...TIERS.map((t) => levelPhoto(t.id)), ...BADGES.map((b) => badgePhoto(b.id)), ...Object.values(BANNERS).map((b) => b.file)]) expect(existsSync(join(import.meta.dirname, "../../client/public/space", f)), f).toBe(true);
    expect(Object.keys(LOGOS).sort()).toEqual(PLATFORMS.map((p) => p.id).sort());
  });
  it("caps each rule", () => {
    const at = new Date();
    const lines = applyCaps(Array.from({ length: 7 }, () => ({ rule: "project_published" as const, label: "p", points: 10, occurredAt: at })));
    expect(lines.reduce((n, l) => n + l.points, 0)).toBe(50);
    expect(RULES.every((r) => r.cap >= (r.points ?? 0))).toBe(true);
  });
  it("splits the year into semesters", () => {
    expect(seasonFor(new Date("2026-12-23T00:00:00Z")).name).toBe("Autumn 2026");
    expect(seasonFor(new Date("2027-01-01T00:00:00Z")).slug).toBe("2027-spring");
    expect(seasonFor(new Date("2027-06-30T23:59:59Z")).slug).toBe("2027-spring");
  });
  it("keeps CREDITS.md in step with the credits page", () => {
    expect(readFileSync("../CREDITS.md", "utf8")).toBe(creditsMarkdown());
  });
});

describe("verification", () => {
  it("awards points on approval, names the mentor, and clears both on edit", async () => {
    const c = await student();
    const m = await staff("MENTOR");
    const id = await published(c);
    expect(await scoreOf(c)).toBe(10);
    expect((await c.post("/me/reviews", { kind: "PROJECT", id })).status).toBe(201);
    expect((await c.post("/me/reviews", { kind: "PROJECT", id })).status).toBe(409);
    const item = (await m.get("/mentor/queue")).body.pending.find((v: any) => v.project?.id === id);
    expect((await m.post(`/mentor/reviews/${item.id}`, { approve: true, feedback: "Solid work." })).status).toBe(200);
    expect((await m.post(`/mentor/reviews/${item.id}`, { approve: true, feedback: "Again please." })).status).toBe(409);
    await mail(c.user.email, "Your work was verified");
    expect(await scoreOf(c)).toBe(70);
    const seen = (await request(app).get(`/api/projects/${id}`)).body;
    expect(seen.verified).toMatchObject({ by: "MENTOR person", at: expect.any(String) });
    await recomputeScore(await idOf(c));
    expect(await scoreOf(c)).toBe(70);
    await c.put(`/projects/${id}`, project({ title: "Changed" }));
    expect((await c.get(`/projects/${id}`)).body.verified).toBeNull();
    expect(await scoreOf(c)).toBe(10);
  });
  it("separates self-reported from verified achievements and lets a mentor revoke", async () => {
    const c = await student();
    const m = await staff("MENTOR");
    const a = (await c.post("/me/achievements", { title: "Won a thing", issuer: "Club", date: "2026-10-01", evidenceUrl: "https://example.com/x", description: "" })).body.id;
    expect(await scoreOf(c)).toBe(0);
    await c.post("/me/reviews", { kind: "ACHIEVEMENT", id: a });
    const item = (await m.get("/mentor/queue")).body.pending.find((v: any) => v.user.username === c.username);
    await m.post(`/mentor/reviews/${item.id}`, { approve: true, feedback: "Checked." });
    expect(await scoreOf(c)).toBe(40);
    await m.post(`/mentor/reviews/${item.id}/revoke`);
    expect(await scoreOf(c)).toBe(0);
    expect((await board(`/u/${c.username}`)).achievements[0].verified).toBeNull();
  });
  it("scores designer portfolios and refuses developers", async () => {
    const dev = await student();
    const des = await student({ track: "DESIGNER" });
    const m = await staff("MENTOR");
    const input = { kind: "PORTFOLIO", url: "https://example.com/folio" };
    expect((await dev.post("/me/reviews", input)).status).toBe(409);
    await des.post("/me/reviews", input);
    const item = (await m.get("/mentor/queue")).body.pending.find((v: any) => v.user.username === des.username);
    expect((await m.post(`/mentor/reviews/${item.id}`, { approve: true, feedback: "Good work." })).body.error.fields.score).toBeTruthy();
    await m.post(`/mentor/reviews/${item.id}`, { approve: true, score: 80, feedback: "Good work." });
    expect(await scoreOf(des)).toBe(120);
  });
});

describe("leaderboards", () => {
  it("filters, ranks ties equally, and honours every opt-out", async () => {
    const skills = [{ name: "Haskell", level: 70 }];
    const [a, b, c] = [await student({ college: "Rank College", skills }), await student({ college: "Rank College", batch: 2031, skills }), await student({ college: "Rank College", skills })];
    await published(a); await published(a); await published(b); await published(c);
    const path = "/leaderboard/developers?college=rank-college";
    const names = (x: any) => x.rows.map((r: any) => r.username);
    const all = await board(path, b);
    expect(all.rows.map((r: any) => r.rank)).toEqual([1, 2, 2]);
    expect(names(all)[0]).toBe(a.username);
    expect(all.me.username).toBe(b.username);
    expect(names(await board("/leaderboard/developers?batch=2031"))).toEqual([b.username]);
    expect((await board("/leaderboard/developers?skill=haskell")).total).toBe(3);
    expect((await board("/leaderboard/designers?skill=haskell")).total).toBe(0);
    await a.patch("/me/privacy", { leftBoards: ["COLLEGE"] });
    expect(names(await board(path))).not.toContain(a.username);
    expect(names(await board("/leaderboard/developers?skill=haskell"))).toContain(a.username);
    await b.patch("/me/privacy", { showCollege: false });
    expect(names(await board(path))).toEqual([c.username]);
    await c.patch("/me/privacy", { visibility: "PRIVATE" });
    expect((await board(path)).total).toBe(0);
    expect((await request(app).get(`/api/u/${c.username}`)).status).toBe(404);
    expect((await c.get(`/u/${c.username}`)).status).toBe(200);
  });
  it("hides sections from visitors but not from the owner", async () => {
    const c = await student();
    await published(c);
    const sections = (await c.get("/me/settings")).body.sections.map((s: any) => ({ ...s, visible: s.id !== "projects" })).reverse();
    await c.patch("/me/privacy", { sections });
    const seen = await board(`/u/${c.username}`);
    expect(seen.projects).toEqual([]);
    expect(seen.sections.map((s: any) => s.id)).toEqual(["seasons", "achievements", "skills", "highlights", "badges", "accounts"]);
    expect((await c.get(`/u/${c.username}`)).body.projects).toHaveLength(1);
  });
  it("freezes ranks when a season ends and ranks improvement in the next one", async () => {
    const skills = [{ name: "Fortran", level: 60 }];
    const [a, b] = [await student({ skills }), await student({ skills })];
    // Sample data from another test file can leave a more recent past season behind, which would be compared instead.
    await db.season.deleteMany({ where: { closedAt: { not: null } } });
    const past = await db.season.create({ data: { slug: "2020-spring", name: "Spring 2020", startsAt: new Date("2020-01-01"), endsAt: new Date("2020-07-01") } });
    for (const c of [a, b]) await db.user.update({ where: { username: c.username }, data: { createdAt: new Date("2020-02-01") } });
    for (let i = 0; i < 3; i++) await published(b);
    await published(a);
    const [aId, bId] = [await idOf(a), await idOf(b)];
    await db.project.updateMany({ where: { ownerId: { in: [aId, bId] } }, data: { publishedAt: new Date("2020-03-01") } });
    expect(await closeSeasons()).toBe(1);
    expect(await closeSeasons()).toBe(0);
    for (const id of [aId, bId]) await recomputeScore(id);
    await published(a); await published(a);
    expect((await board(`/u/${b.username}`)).seasons[0]).toMatchObject({ name: "Spring 2020", score: 30, rank: 1, total: 2 });
    const up = await board("/leaderboard/developers?sort=improved&skill=fortran");
    expect(up.rows.map((r: any) => [r.username, r.delta])).toEqual([[a.username, 10]]);
    await recomputeScore(bId, await db.season.findUniqueOrThrow({ where: { id: past.id } }));
    expect((await board("/leaderboard/developers?season=2020-spring&skill=fortran")).season.closed).toBe(true);
  });
});

describe("teammates", () => {
  it("allows endorsements only after both accept a shared published project", async () => {
    const [a, b] = [await student(), await student()];
    const id = await published(a);
    const skillId = (await a.get(`/u/${a.username}`)).body.skills[0].id;
    const endorse = () => b.post(`/u/${a.username}/endorse`, { skillId });
    expect((await endorse()).status).toBe(403);
    await a.post(`/projects/${id}/members`, { username: b.username, role: "Tester" });
    expect((await endorse()).status).toBe(403);
    expect((await board(`/projects/${id}`)).members).toHaveLength(1);
    expect((await b.get("/me/dashboard")).body.projectInvites).toHaveLength(1);
    await b.post(`/projects/${id}/accept`);
    expect(await scoreOf(b)).toBe(10);
    expect((await endorse()).status).toBe(201);
    await endorse();
    expect(await scoreOf(a)).toBe(15);
    expect((await a.post(`/u/${a.username}/endorse`, { skillId })).status).toBe(409);
    await a.del(`/projects/${id}/members/${b.username}`);
    expect(await scoreOf(a)).toBe(10);
  });
});

describe("teams", () => {
  it("fills a role once", async () => {
    const [o, x, y] = [await student(), await student(), await student()];
    const { id } = (await o.post("/teams", { name: "Crew", pitch: "We build a thing together.", goal: "", myRole: "Lead", slots: [{ role: "Designer", skill: "Figma" }] })).body;
    const slotId = (await board(`/teams/${id}`)).slots[1].id;
    expect((await board("/teams?q=figma")).teams.map((t: any) => t.id)).toContain(id);
    await x.post(`/teams/${id}/apply`, { slotId, message: "Me" });
    expect((await x.post(`/teams/${id}/apply`, { slotId })).status).toBe(409);
    expect((await o.post(`/teams/${id}/invite`, { slotId, username: y.username })).status).toBe(201);
    const [application, invite] = (await o.get(`/teams/${id}`)).body.requests;
    expect((await x.post(`/teams/requests/${application.id}/accept`)).status).toBe(404);
    const answers = await Promise.all([o.post(`/teams/requests/${application.id}/accept`), y.post(`/teams/requests/${invite.id}/accept`)]);
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await board("/teams?q=figma")).teams.map((t: any) => t.id)).not.toContain(id);
  });
});

describe("challenges", () => {
  it("creates weekly briefs once, takes entries and lets mentors pick winners after the end", async () => {
    await ensureChallenges(); await ensureChallenges();
    const list = (await board("/challenges")).challenges;
    expect(list.map((c: any) => c.kind).sort()).toEqual(["CODING", "DESIGN"]);
    const id = list[0].id;
    const [a, b, m] = [await student(), await student(), await staff("MENTOR")];
    const entry = { title: "Mine", url: "https://example.com/a", notes: "" };
    for (const c of [a, b, a]) expect((await c.put(`/challenges/${id}/entry`, entry)).status).toBe(200);
    const entries = (await board(`/challenges/${id}`)).entries;
    expect(entries).toHaveLength(2);
    expect(await scoreOf(a)).toBe(15);
    const winners = [{ entryId: entries.find((e: any) => e.user.username === a.username).id, place: 1 }];
    expect((await m.put(`/challenges/${id}/winners`, { winners })).status).toBe(409);
    await db.challenge.update({ where: { id }, data: { endsAt: new Date(Date.now() - 1000) } });
    expect((await a.put(`/challenges/${id}/winners`, { winners })).status).toBe(403);
    expect((await m.put(`/challenges/${id}/winners`, { winners })).status).toBe(200);
    expect(await scoreOf(a)).toBe(135);
    expect((await b.put(`/challenges/${id}/entry`, entry)).status).toBe(409);
    await m.put(`/challenges/${id}/winners`, { winners: [] });
    expect(await scoreOf(a)).toBe(15);
  });
});

describe("recruiters", () => {
  it("lists opted-in verified work and delivers only confirmed messages", async () => {
    const c = await student();
    const id = await published(c);
    await db.project.update({ where: { id }, data: { verifiedAt: new Date() } });
    const g = await guest();
    const people = async () => (await g.get("/recruiters")).body.people.map((p: any) => p.username);
    const contact = { name: "Rhea", company: "Acme", email: "rhea@acme.test", message: "We liked your project and want to talk." };
    expect(await people()).not.toContain(c.username);
    expect((await g.post(`/recruiters/${c.username}/contact`, contact)).status).toBe(404);
    await c.patch("/me/privacy", { openToRecruiters: true });
    expect(await people()).toContain(c.username);
    expect(JSON.stringify((await g.get("/recruiters")).body)).not.toContain(c.user.email);
    expect((await g.post(`/recruiters/${c.username}/contact`, contact)).status).toBe(202);
    expect((await c.get("/me/dashboard")).body.contacts).toHaveLength(0);
    const { token } = await mail("rhea@acme.test", "Confirm your message");
    expect((await g.post("/recruiter-confirm", { token })).status).toBe(200);
    expect((await g.post("/recruiter-confirm", { token })).status).toBe(400);
    expect((await mail(c.user.email, "Rhea from Acme")).text).toContain("Reply-To: rhea@acme.test");
    expect((await c.get("/me/dashboard")).body.contacts[0].company).toBe("Acme");
  });
});
it("uses the current season", async () => expect((await currentSeason()).closedAt).toBeNull());

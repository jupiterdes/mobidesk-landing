import type { Server } from "node:http";
import request from "supertest";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "../src/lib/db";
import { ensureDemo } from "../src/lib/demo";
import { env } from "../src/lib/env";
import { app, clearMail, fakeUpstream, guest, idOf, project, published, staff, student, upstream } from "./helpers";

let server: Server;
beforeAll(async () => { await clearMail(); server = await fakeUpstream(); });
afterAll(async () => { server.close(); await db.$disconnect(); });
const bin = (r: request.Test) => r.buffer(true).parse((res, cb) => { const out: Buffer[] = []; res.on("data", (d) => out.push(d)).on("end", () => cb(null, Buffer.concat(out))); });

describe("connected accounts", () => {
  it("connects GitHub with a one-time state and revokes the token", async () => {
    const c = await student();
    const connect = async (who: typeof c, code: string) => {
      const url = new URL((await who.post("/connect/github/oauth")).body.url);
      expect(url.searchParams.has("scope")).toBe(false);
      const path = `/connect/github/callback?state=${url.searchParams.get("state")}&code=${code}`;
      return { path, to: (await who.get(path)).headers.location };
    };
    expect((await connect(c, "bad")).to).toContain("github=failed");
    const ok = await connect(c, "good");
    expect(ok.to).toContain("github=connected");
    expect(upstream.revoked).toBe(1);
    expect((await c.get(ok.path)).headers.location).toContain("github=expired");
    expect((await c.get("/me/score")).body.score).toBe(21);
    expect(JSON.stringify(await db.connectedAccount.findMany())).not.toContain("tok");
    expect((await connect(await student(), "good")).to).toContain("github=taken");
    await c.del("/connect/github");
    expect((await c.get("/me/score")).body.score).toBe(0);
  });
  it("connects Codeforces only once the code is on the profile", async () => {
    const c = await student();
    expect((await c.post("/connect/codeforces/start", { handle: "nobody" })).body.error.fields.handle).toBeTruthy();
    const { code } = (await c.post("/connect/codeforces/start", { handle: "coder" })).body;
    expect((await c.post("/connect/codeforces/confirm")).status).toBe(409);
    upstream.cfOrganization = `My college ${code}`;
    expect((await c.post("/connect/codeforces/confirm")).status).toBe(200);
    expect((await c.get("/me/score")).body.score).toBe(110);
    upstream.rating = 1800;
    await c.post("/connect/codeforces/refresh");
    expect((await c.get("/me/score")).body.score).toBe(160);
  });
  it("reads Codewars, Stack Overflow and DEV, and adds every account up", async () => {
    const c = await student();
    let sum = 0;
    for (const [id, handle, points] of [["codewars", "Kata", 80], ["stackoverflow", "42", 60], ["dev", "writer", 70]] as const) {
      const { code } = (await c.post(`/connect/${id}/start`, { handle })).body;
      upstream.proof = "";
      expect((await c.post(`/connect/${id}/confirm`)).status).toBe(409);
      upstream.proof = `hello ${code}`;
      expect((await c.post(`/connect/${id}/confirm`)).body).toEqual({ pending: false });
      expect((await c.get("/me/score")).body.score).toBe(sum += points);
    }
    const profile = (await request(app).get(`/api/u/${c.username}`)).body;
    expect(profile.accounts.map((a: any) => a.provider)).toEqual(["codewars", "dev", "stackoverflow"]);
    expect(profile.badges.find((b: any) => b.id === "docked")).toMatchObject({ count: 3, level: 2 });
    await c.patch("/me/privacy", { showAccounts: false });
    const hidden = (await request(app).get(`/api/u/${c.username}`)).body;
    expect(hidden.accounts).toEqual([]);
    expect(hidden.badges.some((b: any) => b.id === "docked")).toBe(false);
    expect((await request(app).get("/api/leaderboard/developers?platform=codewars")).body.rows.some((r: any) => r.username === c.username)).toBe(false);
  });
  it("needs a mentor for platforms without an official API, and keeps the mentor's number", async () => {
    const c = await student(), rival = await student();
    const m = await staff("MENTOR");
    expect((await c.post("/connect/behance/start", { handle: "me" })).status).toBe(409);
    expect((await c.post("/connect/myspace/start", { handle: "me" })).status).toBe(404);
    const send = async (who: typeof c, value?: number) => { const { code } = (await who.post("/connect/leetcode/start", { handle: "Solver" })).body; return { code, res: await who.post("/connect/leetcode/confirm", value === undefined ? {} : { value }) }; };
    expect((await send(c)).res.body.error.fields.value).toBeTruthy();
    const { code, res } = await send(c, 2400);
    expect(res.body).toEqual({ pending: true });
    await send(rival, 2400);
    expect((await c.get("/me/score")).body.score).toBe(0);
    const queue = (await m.get("/mentor/queue")).body.pending.filter((r: any) => r.kind === "ACCOUNT");
    const item = queue.find((r: any) => r.user.username === c.username);
    expect(item.account).toMatchObject({ provider: "leetcode", handle: "Solver", claim: 2400, code });
    expect((await m.post(`/mentor/reviews/${item.id}`, { approve: true, score: null, feedback: "Looks fine" })).status).toBe(400);
    expect((await m.post(`/mentor/reviews/${item.id}`, { approve: true, score: 1900, feedback: "The profile shows 1900." })).status).toBe(200);
    expect((await c.get("/me/score")).body.score).toBe(150);
    const other = queue.find((r: any) => r.user.username === rival.username);
    expect((await m.post(`/mentor/reviews/${other.id}`, { approve: true, score: 1900, feedback: "Same handle" })).status).toBe(409);
    const board = (await request(app).get(`/api/leaderboard/developers?platform=leetcode&q=${encodeURIComponent(c.user.name)}`)).body;
    expect(board.rows).toHaveLength(1);
    expect(board.rows[0]).toMatchObject({ username: c.username, rank: 1, accounts: [{ provider: "leetcode", value: 1900, points: 150 }] });
    // A number checked by a person has to be checked again each season.
    await db.connectedAccount.updateMany({ where: { user: { username: c.username } }, data: { refreshedAt: new Date("2020-01-01") } });
    expect((await c.get("/me/accounts")).body.accounts[0].current).toBe(false);
    expect((await request(app).get("/api/leaderboard/developers?platform=leetcode")).body.rows).toEqual([]);
    expect((await m.post(`/mentor/reviews/${item.id}/revoke`)).status).toBe(200);
    expect((await c.get("/me/accounts")).body.accounts).toEqual([]);
  });
});

describe("AI feedback", () => {
  it("is stored, private, limited and never changes the score", async () => {
    const c = await student();
    const id = await published(c);
    upstream.ai = "not json";
    expect((await c.post(`/projects/${id}/feedback`)).status).toBe(502);
    upstream.ai = JSON.stringify({ strengths: ["Clear summary."], improvements: ["Add tests."], nextStep: "Write one test." });
    const before = (await c.get("/me/score")).body.score;
    const res = await c.post(`/projects/${id}/feedback`);
    expect([res.status, res.body.model]).toEqual([201, "test-model"]);
    expect((await c.get("/me/score")).body.score).toBe(before);
    expect((await request(app).get(`/api/projects/${id}`)).body.feedback).toBeNull();
    for (let i = 0; i < 4; i++) await c.post(`/projects/${id}/feedback`);
    expect((await c.post(`/projects/${id}/feedback`)).status).toBe(429);
  });
});

describe("exports", () => {
  it("renders cards, QR code, badge and resume", async () => {
    const c = await student({ name: "अमृता Kulkarni" });
    await published(c);
    for (const [shape, width, height] of [["landscape", 1200, 675], ["portrait", 900, 1200], ["og", 1200, 630]] as const) {
      const res = await bin(request(app).get(`/api/u/${c.username}/card.png?shape=${shape}&download=1`));
      expect(res.headers["content-disposition"]).toContain("attachment");
      expect(await sharp(res.body).metadata()).toMatchObject({ format: "png", width, height });
    }
    expect((await request(app).get(`/api/u/${c.username}/qr.svg`)).body.toString()).toContain("<svg");
    const svg = (await request(app).get(`/api/badge/${c.username}.svg`));
    expect(svg.headers["cross-origin-resource-policy"]).toBe("cross-origin");
    expect(svg.body.toString()).not.toMatch(/<text|<script/);
    const pdf = await bin(c.get("/resume.pdf"));
    expect(pdf.body.subarray(0, 5).toString()).toBe("%PDF-");
    expect((await request(app).get("/api/resume.pdf")).status).toBe(401);
    await c.patch("/me/privacy", { visibility: "PRIVATE" });
    for (const p of [`/api/u/${c.username}/card.png`, `/api/badge/${c.username}.svg`]) expect((await request(app).get(p)).status).toBe(404);
  });
});

describe("demo account", () => {
  it("signs in, is filled with labelled samples, and stays inside them", async () => {
    await ensureDemo();
    const real = await student();
    await published(real);
    const d = await guest();
    expect((await d.post("/auth/demo")).body.user).toMatchObject({ isDemo: true, isSample: true, role: "STUDENT" });
    const dash = (await d.get("/me/dashboard")).body;
    expect(dash.standing.rank.position).toBeGreaterThan(0);
    expect(dash.projects.length).toBeGreaterThanOrEqual(3);
    expect(dash.teamInvites.length).toBeGreaterThanOrEqual(2);

    const blocked: [string, Promise<{ status: number; body: any }>][] = [
      ["password", d.post("/auth/password", { current: env.DEMO_PASSWORD, password: "another password" })],
      ["email", d.post("/auth/email", { email: "x@y.test", password: env.DEMO_PASSWORD })],
      ["delete", d.post("/auth/delete", { password: env.DEMO_PASSWORD })],
      ["github", d.post("/connect/github/oauth")],
      ["codeforces", d.post("/connect/codeforces/start", { handle: "coder" })],
      ["disconnect", d.del("/connect/github")],
      ["upload", d.post("/me/uploads")],
      ["contact", d.post(`/recruiters/${real.username}/contact`, { name: "Demo", company: "Demo", email: "a@b.test", message: "Hello there, this is a message" })],
      ["ai", d.post(`/projects/${dash.projects[0].id}/feedback`)],
      ["rename", d.patch("/me/profile", { name: "Someone Else" })],
    ];
    for (const [what, r] of blocked) expect([what, (await r).body.error?.code]).toEqual([what, "DEMO"]);
    for (const p of ["/admin/users", "/admin/overview", "/mentor/queue"]) expect((await d.get(p)).status).toBe(403);
    // Even if the row were promoted by mistake, staff pages stay closed.
    await db.user.updateMany({ where: { isDemo: true }, data: { role: "ADMIN" } });
    expect((await d.get("/admin/users")).status).toBe(403);
    await db.user.updateMany({ where: { isDemo: true }, data: { role: "STUDENT" } });

    const invite = await d.post(`/projects/${dash.projects.find((p: any) => p.isOwner).id}/members`, { username: real.username, role: "Dev" });
    expect(invite.body.error.code).toBe("SAMPLE");
    expect((await d.post("/teams/requests/" + dash.teamInvites[0].id + "/accept")).status).toBe(200);
  });
  it("keeps sample data off real boards and resets", async () => {
    const real = (await request(app).get("/api/leaderboard/developers")).body;
    expect(real.rows.length).toBeGreaterThan(0);
    expect(real.rows.every((r: any) => !r.isSample)).toBe(true);
    const sample = (await request(app).get("/api/leaderboard/developers?sample=1")).body;
    expect(sample.rows.every((r: any) => r.isSample)).toBe(true);
    expect((await request(app).get("/api/teams")).body.teams.every((t: any) => !t.owner.isSample)).toBe(true);
    const titles = async (q: string) => (await request(app).get(`/api/challenges${q}`)).body.challenges.map((c: any) => c.title);
    expect(await titles("?sample=1")).toContain("Sort the lost and found");
    expect(await titles("")).not.toContain("Sort the lost and found");
    const d = await guest();
    await d.post("/auth/demo");
    await d.patch("/me/profile", { headline: "vandalised" });
    await ensureDemo();
    expect((await request(app).get("/api/u/demo")).body.user.headline).toBe("vandalised");
    await db.appState.update({ where: { key: "demo-reset" }, data: { value: "2000-01-01" } });
    await ensureDemo();
    expect((await request(app).get("/api/u/demo")).body.user.headline).not.toBe("vandalised");
  });
  it("accepts the password from the environment and switches off", async () => {
    const d = await guest();
    expect((await d.post("/auth/login", { email: "demo@rankerrrz.test", password: env.DEMO_PASSWORD })).status).toBe(200);
    const was = env.ENABLE_DEMO;
    env.ENABLE_DEMO = false;
    try {
      expect((await d.get("/me/settings")).status).toBe(401);
      expect((await d.post("/auth/demo")).status).not.toBe(200);
      await ensureDemo();
      expect(await db.user.count({ where: { isSample: true } })).toBe(0);
    } finally { env.ENABLE_DEMO = was; }
  });
});

it("reports 503 without details when the database fails", async () => {
  const spy = vi.spyOn(db, "$queryRaw").mockRejectedValue(new Error("password=hunter2 host=db"));
  const res = await request(app).get("/api/health");
  spy.mockRestore();
  expect([res.status, res.body]).toEqual([503, { status: "unavailable", database: "down" }]);
});
it("lets staff open unpublished work but keeps it from visitors", async () => {
  const c = await student();
  const { id } = (await c.post("/projects", project())).body;
  expect((await request(app).get(`/api/projects/${id}`)).status).toBe(404);
  expect((await (await staff("MENTOR")).get(`/projects/${id}`)).status).toBe(200);
  expect(await idOf(c)).toBeTruthy();
});

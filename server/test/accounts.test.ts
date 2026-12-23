import request from "supertest";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { env } from "../src/lib/env";
import { db } from "../src/lib/db";
import { app, clearMail, guest, idOf, mail, PASSWORD, project, published, staff, student } from "./helpers";

beforeAll(clearMail);
afterAll(() => db.$disconnect());

describe("health", () => {
  it("answers ping and health", async () => {
    expect((await request(app).get("/api/ping")).body).toEqual({ message: "pong" });
    const h = await request(app).get("/api/health");
    expect([h.status, h.body]).toEqual([200, { status: "ok", database: "up" }]);
  });
  it("returns JSON 404 for unknown endpoints", async () => {
    expect((await request(app).get("/api/nope")).body.error.code).toBe("NOT_FOUND");
  });
});

describe("accounts", () => {
  it("registers, verifies once, logs out and logs in", async () => {
    const c = await guest();
    const input = { name: "Asha", email: "Asha@College.test", password: PASSWORD };
    expect((await c.post("/auth/register", input)).status).toBe(202);
    const saved = await db.user.findUniqueOrThrow({ where: { email: "asha@college.test" } });
    expect(saved.passwordHash).toMatch(/^\$argon2id\$/);
    expect((await c.post("/auth/login", input)).body.error.code).toBe("UNVERIFIED");
    const { token } = await mail("asha@college.test", "Confirm your email");
    expect((await c.post("/auth/verify", { token })).body.user.onboarded).toBe(false);
    expect((await (await guest()).post("/auth/verify", { token })).status).toBe(400);
    expect((await c.get("/me/dashboard")).body.error.code).toBe("ONBOARDING");
    await c.post("/auth/logout");
    expect((await c.get("/me/settings")).status).toBe(401);
    expect((await c.post("/auth/login", input)).body.user.name).toBe("Asha");
  });

  it("does not reveal whether an address is registered", async () => {
    const c = await student();
    const g = await guest();
    const known = (await g.post("/auth/register", { name: "Someone", email: c.user.email, password: PASSWORD }));
    const fresh = (await g.post("/auth/register", { name: "Someone", email: "fresh@college.test", password: PASSWORD }));
    expect([known.status, known.body]).toEqual([fresh.status, fresh.body]);
    await mail(c.user.email, "You already have an account");
    expect((await g.post("/auth/forgot", { email: "missing@college.test" })).status).toBe(202);
  });

  it("resets a password and ends other sessions", async () => {
    const c = await student();
    await (await guest()).post("/auth/forgot", { email: c.user.email });
    const { token } = await mail(c.user.email, "Reset your password");
    const other = await guest();
    expect((await other.post("/auth/reset", { token, password: "short" })).body.error.fields.password).toBeTruthy();
    expect((await other.post("/auth/reset", { token, password: "a brand new password" })).status).toBe(200);
    expect((await c.get("/me/settings")).status).toBe(401);
    expect((await (await guest()).post("/auth/login", { email: c.user.email, password: PASSWORD })).status).toBe(401);
  });

  it("changes email only after the new address confirms", async () => {
    const c = await student();
    const old = c.user.email;
    expect((await c.post("/auth/email", { email: "moved@college.test", password: "wrong" })).status).toBe(400);
    await c.post("/auth/email", { email: "moved@college.test", password: PASSWORD });
    expect((await db.user.findUnique({ where: { email: old } }))).not.toBeNull();
    const res = await c.post("/auth/verify", { token: (await mail("moved@college.test", "Confirm your new email")).token });
    expect(res.body.user.email).toBe("moved@college.test");
  });

  it("deletes an account with its data", async () => {
    const c = await student();
    const id = await published(c);
    expect((await c.post("/auth/delete", { password: "nope" })).status).toBe(400);
    expect((await c.post("/auth/delete", { password: PASSWORD })).status).toBe(200);
    expect(await db.project.findUnique({ where: { id } })).toBeNull();
    expect((await request(app).get(`/api/u/${c.username}`)).status).toBe(404);
  });
});

describe("protection", () => {
  it("rejects writes without a valid CSRF token or from another origin", async () => {
    const c = await student();
    expect((await c.agent.patch("/api/me/profile").send({ headline: "x" })).body.error.code).toBe("CSRF");
    expect((await c.agent.patch("/api/me/profile").set("x-csrf-token", "x".repeat(43)).send({})).status).toBe(403);
    expect((await c.agent.patch("/api/me/profile").set("x-csrf-token", c.csrf).set("origin", "https://evil.test").send({})).status).toBe(403);
  });
  it("accepts a hidden origin only with a valid token", async () => {
    const c = await student();
    const send = (token: string) => c.agent.patch("/api/me/profile").set("x-csrf-token", token).set("origin", "null").send({});
    expect((await send(c.csrf)).body.error?.code).not.toBe("CSRF");
    expect((await send("x".repeat(43))).body.error.code).toBe("CSRF");
  });
  it("signs in without cookies only when header sessions are on", async () => {
    const c = await student();
    const { email } = c.user;
    const login = () => request(app).post("/api/auth/login").set("x-rk-session", "").send({ email, password: PASSWORD });
    expect((await login()).body.error.code).toBe("COOKIES");
    expect((await request(app).get("/api/auth/me")).body).not.toHaveProperty("session");
    env.HEADER_SESSIONS = true;
    try {
      expect((await request(app).post("/api/auth/login").send({ email, password: PASSWORD })).body.error.code).toBe("COOKIES");
      const token = (await login()).body.session;
      const me = () => request(app).get("/api/auth/me").set("x-rk-session", token);
      expect((await me()).body.user.email).toBe(email);
      env.HEADER_SESSIONS = false;
      expect((await me()).body.user).toBeNull();
      env.HEADER_SESSIONS = true;
      expect((await request(app).post("/api/auth/logout").set("x-rk-session", token)).body).toMatchObject({ user: null, session: "" });
      expect((await me()).body.user).toBeNull();
    } finally { env.HEADER_SESSIONS = false; }
  });
  it("says when the browser sends no cookies", async () => {
    const res = await request(app).post("/api/auth/login").set("x-csrf-token", "x".repeat(43)).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("COOKIES");
  });
  it("sets httpOnly cookies and security headers", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(String(res.headers["set-cookie"])).toMatch(/HttpOnly/);
    expect(res.headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  });
  it("limits login attempts", async () => {
    const strict = createApp();
    const agent = request.agent(strict);
    const { csrf } = (await agent.get("/api/auth/me")).body;
    let last = 0;
    for (let i = 0; i < 21; i++) last = (await agent.post("/api/auth/login").set("x-csrf-token", csrf).send({ email: "a@b.co", password: "x" })).status;
    expect(last).toBe(429);
  });
  it("enforces roles on the server", async () => {
    const s = await student();
    const m = await staff("MENTOR");
    expect((await s.get("/admin/users")).status).toBe(403);
    expect((await s.get("/mentor/queue")).status).toBe(403);
    expect((await m.get("/mentor/queue")).status).toBe(200);
    expect((await m.get("/admin/users")).status).toBe(403);
    expect((await (await guest()).get("/admin/users")).status).toBe(401);
  });
  it("lets an admin change roles and suspend, with an audit trail", async () => {
    const a = await staff("ADMIN");
    const s = await student();
    const id = await idOf(s);
    expect((await a.patch(`/admin/users/${await idOf(a)}`, { role: "STUDENT" })).status).toBe(409);
    expect((await a.patch(`/admin/users/${id}`, { suspended: true })).status).toBe(200);
    expect((await s.get("/me/settings")).status).toBe(401);
    expect((await request(app).get(`/api/u/${s.username}`)).status).toBe(404);
    expect((await a.get("/admin/audit")).body[0].action).toBe("user.update");
  });
  it("stops one user editing another's work", async () => {
    const a = await student();
    const b = await student();
    const id = await published(a);
    expect((await b.put(`/projects/${id}`, project())).status).toBe(404);
    expect((await b.del(`/projects/${id}`)).status).toBe(404);
  });
  it("rejects script links", async () => {
    const c = await student();
    expect((await c.post("/projects", project({ liveUrl: "javascript:alert(1)" }))).body.error.fields.liveUrl).toBeTruthy();
  });
});

describe("uploads", () => {
  it("re-encodes images and rejects everything else", async () => {
    const c = await student();
    const up = (buf: Buffer, name: string) => c.agent.post("/api/me/uploads").set("x-csrf-token", c.csrf).attach("file", buf, name);
    const png = await sharp({ create: { width: 30, height: 20, channels: 3, background: "#f00" } }).withExif({ IFD0: { Copyright: "secret-place" } }).png().toBuffer();
    const ok = await up(png, "a.png");
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({ width: 30, height: 20, url: expect.stringMatching(/^\/uploads\/[\w-]+\.webp$/) });
    const file = await request(app).get(ok.body.url);
    expect(file.headers["content-type"]).toBe("image/webp");
    expect((file.body as Buffer).includes("secret-place")).toBe(false);
    expect((await up(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>"), "a.svg")).status).toBe(400);
    expect((await up(Buffer.from("MZ not an image"), "a.png")).status).toBe(400);
    expect((await up(Buffer.alloc(6 * 1024 * 1024), "big.png")).body.error.message).toMatch(/5 MB/);
    const thief = await student();
    expect((await thief.post("/projects", project({ coverId: ok.body.id }))).body.error.code).toBe("UPLOAD");
  });
});

import { createServer } from "node:http";
import { readdir, readFile, rm } from "node:fs/promises";
import request from "supertest";
import { createApp } from "../src/app";
import { db } from "../src/lib/db";
import { env } from "../src/lib/env";

export const app = createApp({ limitScale: 1000 });
export const PASSWORD = "correct horse battery";

export class Client {
  agent = request.agent(app);
  csrf = "";
  user: any = null;
  username = "";
  async start() {
    this.keep((await this.agent.get("/api/auth/me").expect(200)).body);
    return this;
  }
  keep(b: any) { if (b?.csrf) { this.csrf = b.csrf; this.user = b.user; } }
  get(path: string) { return this.agent.get(`/api${path}`); }
  async send(method: "post" | "put" | "patch" | "delete", path: string, data?: object) {
    const res = await this.agent[method](`/api${path}`).set("x-csrf-token", this.csrf).send(data);
    this.keep(res.body);
    return res;
  }
  post(path: string, data?: object) { return this.send("post", path, data); }
  put(path: string, data?: object) { return this.send("put", path, data); }
  patch(path: string, data?: object) { return this.send("patch", path, data); }
  del(path: string) { return this.send("delete", path); }
}
export const guest = () => new Client().start();

/** Newest message to an address. Mail is written shortly after the response, so this waits for it. */
export async function mail(to: string, subject: string) {
  for (let i = 0; i < 60; i++) {
    for (const f of (await readdir(env.MAIL_DIR).catch(() => [])).sort().reverse()) {
      const text = await readFile(`${env.MAIL_DIR}/${f}`, "utf8");
      if (text.startsWith(`To: ${to}\n`) && text.includes(`Subject: ${subject}`)) return { text, token: /token=([\w-]+)/.exec(text)?.[1] ?? "" };
    }
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`No mail "${subject}" to ${to}`);
}
export const clearMail = () => rm(env.MAIL_DIR, { recursive: true, force: true });

let n = 0;
export async function student(over: { track?: string; college?: string; batch?: number; skills?: { name: string; level: number }[]; name?: string } = {}) {
  const c = await guest();
  const id = ++n + Math.random().toString(36).slice(2, 6);
  const email = `s${id}@college.test`;
  c.username = `student-${id}`;
  await c.post("/auth/register", { name: over.name ?? `Student ${id}`, email, password: PASSWORD });
  await c.post("/auth/verify", { token: (await mail(email, "Confirm your email")).token });
  const res = await c.post("/me/onboarding", { username: c.username, track: over.track ?? "DEVELOPER", college: over.college ?? "Test College", batch: over.batch ?? 2027, course: "CS", headline: "Builds things", skills: over.skills ?? [{ name: "TypeScript", level: 80 }] });
  if (res.status !== 200) throw new Error(JSON.stringify(res.body));
  await c.start();
  return c;
}
export async function staff(role: "MENTOR" | "ADMIN") {
  const c = await student({ name: `${role} person` });
  await db.user.update({ where: { username: c.username }, data: { role } });
  return c;
}
export const project = (over: object = {}) => ({
  kind: "DEVELOPER", title: "Night Bus", summary: "Shows the last bus home.", description: "", role: "Developer", stack: ["Go"], repoUrl: "https://github.com/x/y", problem: "", process: "", outcome: "", images: [], ...over,
});
export async function published(c: Client, over: object = {}) {
  const { body } = await c.post("/projects", project(over));
  const r = await c.post(`/projects/${body.id}/publish`);
  if (r.status !== 200) throw new Error(JSON.stringify(r.body));
  return body.id as string;
}
export const idOf = async (c: Client) => (await db.user.findUniqueOrThrow({ where: { username: c.username } })).id;

/** Stand-in for GitHub, Codeforces and the AI provider. */
export const upstream = { cfOrganization: "", proof: "", rating: 1500, ai: "" as string, githubId: 77, revoked: 0, prompts: [] as string[] };
export function fakeUpstream() {
  const server = createServer((req, res) => {
    let data = "";
    req.on("data", (c) => (data += c)).on("end", () => {
      const out = (b: unknown, status = 200) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(b));
      const url = req.url ?? "";
      if (url === "/login/oauth/access_token") return out(JSON.parse(data).code === "good" ? { access_token: "tok" } : { error: "bad" });
      if (url === "/gh/user") return out({ id: upstream.githubId, login: "octo" });
      if (url.startsWith("/gh/users/octo/repos")) return out([{ name: "mine", fork: false, pushed_at: new Date().toISOString(), stargazers_count: 2 }, { name: "old", fork: false, pushed_at: "2019-01-01T00:00:00Z", stargazers_count: 0 }, { name: "forked", fork: true, pushed_at: new Date().toISOString(), stargazers_count: 9 }]);
      if (url.startsWith("/gh/applications/")) { upstream.revoked++; return res.writeHead(204).end(); }
      if (url.startsWith("/cf/user.info")) return url.includes("nobody") ? out({ status: "FAILED" }, 400) : out({ status: "OK", result: [{ handle: "Coder", organization: upstream.cfOrganization, rating: upstream.rating, maxRating: 1600, rank: "specialist" }] });
      if (url.startsWith("/cw/users/Kata")) return out({ id: "k1", username: "Kata", clan: upstream.proof, honor: 1000 });
      if (url.startsWith("/se/users/42")) return out({ items: [{ user_id: 42, display_name: "Asker", reputation: 200, location: upstream.proof }] });
      if (url.startsWith("/dev/users/by_username")) return out({ id: 9, username: "writer", summary: upstream.proof });
      if (url.startsWith("/dev/articles")) return out([{ public_reactions_count: 60 }, { public_reactions_count: 40 }]);
      if (url === "/ai/chat/completions") { upstream.prompts.push(data); return out({ choices: [{ message: { content: upstream.ai } }] }); }
      out({}, 404);
    });
  });
  return new Promise<typeof server>((ok) => server.listen(4999, "127.0.0.1", () => ok(server)));
}

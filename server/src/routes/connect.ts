import { randomBytes } from "node:crypto";
import { Router } from "express";
import type { Prisma, Provider } from "../generated/client";
import { codeforcesSchema } from "../../../shared/schemas";
import { claimToken, issueToken, noDemo, requireMember, sha } from "../lib/auth";
import { db } from "../lib/db";
import { env, features } from "../lib/env";
import { ApiError, body, conflict, notFound, param, queryText } from "../lib/http";
import type { Limits } from "../lib/limits";
import { recomputeScore } from "../lib/score";

const json = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(12_000), headers: { accept: "application/json", "user-agent": "Rankerrrz", ...init.headers } });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return (await res.json()) as T;
};
async function save(userId: string, provider: Provider, externalId: string, handle: string, data: Prisma.InputJsonValue) {
  const taken = await db.connectedAccount.findUnique({ where: { provider_externalId: { provider, externalId } } });
  if (taken && taken.userId !== userId) throw conflict("This account is already connected to another profile.");
  const values = { externalId, handle, data, refreshedAt: new Date() };
  await db.connectedAccount.upsert({ where: { userId_provider: { userId, provider } }, create: { userId, provider, ...values }, update: values });
  await recomputeScore(userId);
}

interface CfUser { handle: string; organization?: string; firstName?: string; lastName?: string; rating?: number; maxRating?: number; rank?: string }
async function codeforcesUser(handle: string) {
  try {
    return (await json<{ result: CfUser[] }>(`${env.CODEFORCES_API_URL}/user.info?handles=${encodeURIComponent(handle)}`)).result[0]!;
  } catch (e) {
    if (e instanceof Error && e.message.endsWith("400")) throw new ApiError(400, "INVALID", "Check the highlighted fields.", { handle: "Codeforces has no user with this handle" });
    throw new ApiError(502, "UPSTREAM", "Codeforces did not answer. Try again in a minute.");
  }
}
const cfData = (u: CfUser) => ({ rating: u.rating ?? 0, maxRating: u.maxRating ?? 0, rank: u.rank ?? "unrated" });

export function connectRoutes(limits: Limits) {
  const r = Router();
  r.use(requireMember, noDemo);
  const callback = `${env.APP_URL}/api/connect/github/callback`;

  r.post("/github/start", limits.heavy, async (req, res) => {
    if (!features.github) throw new ApiError(503, "GITHUB_OFF", "GitHub sign-in is not set up on this server.");
    const state = await issueToken("OAUTH_STATE", req.user!.id, 10);
    // No scope: Rankerrrz only reads public data.
    res.json({ url: `${env.GITHUB_URL}/login/oauth/authorize?${new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID!, redirect_uri: callback, state, allow_signup: "false" })}` });
  });
  r.get("/github/callback", limits.heavy, async (req, res) => {
    const back = (result: string) => res.redirect(`/settings?github=${result}#accounts`);
    const state = queryText(req, "state");
    const code = queryText(req, "code");
    const row = state && (await claimToken("OAUTH_STATE", state));
    if (!row || row.userId !== req.user!.id) return back("expired");
    if (!code) return back("cancelled");
    try {
      const { access_token: token } = await json<{ access_token?: string }>(`${env.GITHUB_URL}/login/oauth/access_token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: callback }) });
      if (!token) return back("failed");
      const auth = { headers: { authorization: `Bearer ${token}` } };
      const user = await json<{ id: number; login: string }>(`${env.GITHUB_API_URL}/user`, auth);
      const repos = await json<{ name: string; fork: boolean; pushed_at: string; stargazers_count: number }[]>(`${env.GITHUB_API_URL}/users/${encodeURIComponent(user.login)}/repos?type=owner&sort=pushed&per_page=100`, auth);
      await save(req.user!.id, "GITHUB", String(user.id), user.login, { repos: repos.filter((x) => !x.fork).map((x) => ({ name: x.name, pushedAt: x.pushed_at, stars: x.stargazers_count })) });
      // The token has done its job. It is revoked and never stored.
      await fetch(`${env.GITHUB_API_URL}/applications/${env.GITHUB_CLIENT_ID}/token`, { method: "DELETE", signal: AbortSignal.timeout(5000), headers: { authorization: `Basic ${Buffer.from(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`).toString("base64")}`, "content-type": "application/json", "user-agent": "Rankerrrz" }, body: JSON.stringify({ access_token: token }) }).catch(() => undefined);
      return back("connected");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) return back("taken");
      console.error("GitHub connect failed:", e instanceof Error ? e.message : e);
      return back("failed");
    }
  });

  // Codeforces: the user puts a one-time code in their own profile, which only its owner can edit.
  r.post("/codeforces/start", limits.heavy, async (req, res) => {
    const { handle } = body(codeforcesSchema, req);
    const u = await codeforcesUser(handle);
    const code = `rkz-${randomBytes(5).toString("hex")}`;
    await db.token.deleteMany({ where: { userId: req.user!.id, kind: "CODEFORCES" } });
    await db.token.create({ data: { kind: "CODEFORCES", userId: req.user!.id, hash: sha(code + req.user!.id), data: { handle: u.handle, code }, expiresAt: new Date(Date.now() + 30 * 60_000) } });
    res.json({ handle: u.handle, code });
  });
  r.post("/codeforces/confirm", limits.heavy, async (req, res) => {
    const row = await db.token.findFirst({ where: { userId: req.user!.id, kind: "CODEFORCES", expiresAt: { gt: new Date() } } });
    if (!row) throw new ApiError(400, "TOKEN", "The code has expired. Start again.");
    const { handle, code } = row.data as { handle: string; code: string };
    const u = await codeforcesUser(handle);
    if (![u.organization, u.firstName, u.lastName].some((v) => v?.includes(code))) throw conflict("The code is not on that Codeforces profile yet. Save it in the Organization field, then check again.");
    await save(req.user!.id, "CODEFORCES", u.handle.toLowerCase(), u.handle, cfData(u));
    await db.token.delete({ where: { id: row.id } });
    res.json({ ok: true });
  });
  r.post("/codeforces/refresh", limits.heavy, async (req, res) => {
    const a = await db.connectedAccount.findUnique({ where: { userId_provider: { userId: req.user!.id, provider: "CODEFORCES" } } });
    if (!a) throw notFound("That account");
    await save(req.user!.id, "CODEFORCES", a.externalId, a.handle, cfData(await codeforcesUser(a.handle)));
    res.json({ ok: true });
  });
  r.delete("/:provider", async (req, res) => {
    const provider = param(req, "provider").toUpperCase();
    if (provider !== "GITHUB" && provider !== "CODEFORCES") throw notFound("That account");
    await db.connectedAccount.deleteMany({ where: { userId: req.user!.id, provider } });
    await recomputeScore(req.user!.id);
    res.json({ ok: true });
  });
  return r;
}

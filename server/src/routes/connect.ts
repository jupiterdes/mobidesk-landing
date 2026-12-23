import { randomBytes } from "node:crypto";
import { Router, type Request } from "express";
import { platformById } from "../../../shared/platforms";
import { claimSchema, handleSchema } from "../../../shared/schemas";
import { claimToken, issueToken, noDemo, requireMember, sha } from "../lib/auth";
import { db } from "../lib/db";
import { env, features } from "../lib/env";
import { ApiError, body, conflict, notFound, param, queryText } from "../lib/http";
import type { Limits } from "../lib/limits";
import { assertFree, getJson, readAccount, readGithub, saveAccount } from "../lib/platforms";
import { recomputeScore } from "../lib/score";

export function connectRoutes(limits: Limits) {
  const r = Router();
  r.use(requireMember, noDemo);
  const callback = `${env.APP_URL}/api/connect/github/callback`;
  const platform = (req: Request) => {
    const p = platformById(param(req, "provider"));
    if (!p) throw notFound("That platform");
    if (!p.tracks.includes(req.user!.track)) throw conflict(`${p.name} counts for ${p.tracks[0] === "DESIGNER" ? "designers" : "developers"} only.`);
    return p;
  };
  const invalid = (fields: Record<string, string>) => new ApiError(400, "INVALID", "Check the highlighted fields.", fields);

  r.post("/github/oauth", limits.heavy, async (req, res) => {
    if (!features.github) throw new ApiError(503, "GITHUB_OFF", "GitHub sign-in is not set up on this server.");
    const state = await issueToken("OAUTH_STATE", req.user!.id, 10);
    // No scope: Rankerrrz only reads public data.
    res.json({ url: `${env.GITHUB_URL}/login/oauth/authorize?${new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID!, redirect_uri: callback, state, allow_signup: "false" })}` });
  });
  r.get("/github/callback", limits.heavy, async (req, res) => {
    const back = (result: string) => res.redirect(`/accounts?github=${result}`);
    const state = queryText(req, "state");
    const code = queryText(req, "code");
    const row = state && (await claimToken("OAUTH_STATE", state));
    if (!row || row.userId !== req.user!.id) return back("expired");
    if (!code) return back("cancelled");
    try {
      const { access_token: token } = await getJson<{ access_token?: string }>(`${env.GITHUB_URL}/login/oauth/access_token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: callback }) });
      if (!token) return back("failed");
      const headers = { authorization: `Bearer ${token}` };
      await saveAccount(req.user!.id, "github", await readGithub(await getJson(`${env.GITHUB_API_URL}/user`, { headers }), headers));
      // The token has done its job. It is revoked and never stored.
      await fetch(`${env.GITHUB_API_URL}/applications/${env.GITHUB_CLIENT_ID}/token`, { method: "DELETE", signal: AbortSignal.timeout(5000), headers: { authorization: `Basic ${Buffer.from(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`).toString("base64")}`, "content-type": "application/json", "user-agent": "Rankerrrz" }, body: JSON.stringify({ access_token: token }) }).catch(() => undefined);
      return back("connected");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) return back("taken");
      console.error("GitHub connect failed:", e instanceof Error ? e.message : e);
      return back("failed");
    }
  });

  // Ownership: the member puts a one-time code on their own profile, which only its owner can edit.
  const mine = (userId: string, provider: string) => ({ userId, kind: "ACCOUNT" as const, data: { path: ["provider"], equals: provider } });
  r.post("/:provider/start", limits.heavy, async (req, res) => {
    const p = platform(req);
    const { handle: raw } = body(handleSchema, req);
    if (!p.handle.pattern.test(raw)) throw invalid({ handle: `Enter a valid ${p.name} ${p.id === "stackoverflow" ? "user number" : "username"}` });
    const handle = p.mode === "auto" ? (await readAccount(p.id, raw)).handle : raw;
    const code = `rkz-${randomBytes(5).toString("hex")}`;
    await db.token.deleteMany({ where: mine(req.user!.id, p.id) });
    await db.token.create({ data: { kind: "ACCOUNT", userId: req.user!.id, hash: sha(code + req.user!.id), data: { provider: p.id, handle, code }, expiresAt: new Date(Date.now() + 60 * 60_000) } });
    res.json({ handle, code });
  });
  r.post("/:provider/confirm", limits.heavy, async (req, res) => {
    const p = platform(req);
    const userId = req.user!.id;
    const { value } = body(claimSchema, req);
    const row = await db.token.findFirst({ where: { ...mine(userId, p.id), expiresAt: { gt: new Date() } } });
    if (!row) throw new ApiError(400, "TOKEN", "The code has expired. Start again.");
    const { handle, code } = row.data as { handle: string; code: string };
    if (p.mode === "auto") {
      const found = await readAccount(p.id, handle);
      if (!found.proof.some((v) => v?.includes(code))) throw conflict(`The code is not on that ${p.name} profile yet. Save it, wait a moment, then check again.`);
      await saveAccount(userId, p.id, found);
    } else {
      if (req.user!.role !== "STUDENT") throw new ApiError(403, "FORBIDDEN", "Only student accounts go to review.");
      const top = p.levels.at(-1)![0];
      if (value === undefined || (p.id === "kaggle" && value > top)) throw invalid({ value: `Enter your ${p.metric}` });
      await assertFree(userId, p.id, handle.toLowerCase());
      await db.review.deleteMany({ where: { userId, kind: "ACCOUNT", provider: p.id, status: "PENDING" } });
      await db.review.create({ data: { userId, kind: "ACCOUNT", provider: p.id, handle, claim: value, code } });
    }
    await db.token.delete({ where: { id: row.id } });
    res.json({ pending: p.mode === "review" });
  });
  r.post("/:provider/refresh", limits.heavy, async (req, res) => {
    const p = platform(req);
    const a = await db.connectedAccount.findUnique({ where: { userId_provider: { userId: req.user!.id, provider: p.id } } });
    if (!a || p.mode !== "auto") throw notFound("That account");
    const found = await readAccount(p.id, a.handle);
    if (found.externalId !== a.externalId) throw conflict(`${a.handle} now belongs to someone else on ${p.name}. Disconnect it and connect again.`);
    await saveAccount(req.user!.id, p.id, found);
    res.json({ ok: true });
  });
  r.delete("/:provider", async (req, res) => {
    const provider = param(req, "provider");
    if (!platformById(provider)) throw notFound("That platform");
    await db.$transaction([
      db.connectedAccount.deleteMany({ where: { userId: req.user!.id, provider } }),
      db.review.deleteMany({ where: { userId: req.user!.id, kind: "ACCOUNT", provider, status: "PENDING" } }),
    ]);
    await recomputeScore(req.user!.id);
    res.json({ ok: true });
  });
  return r;
}

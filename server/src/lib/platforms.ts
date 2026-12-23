import type { Prisma } from "../generated/client";
import { platformById } from "../../../shared/platforms";
import { db } from "./db";
import { env, features } from "./env";
import { ApiError, conflict } from "./http";
import { recomputeScore } from "./score";

export const getJson = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(12_000), headers: { accept: "application/json", "user-agent": "Rankerrrz", ...init.headers } });
  if (!res.ok) throw Object.assign(new Error(`${new URL(url).host} answered ${res.status}`), { status: res.status });
  return (await res.json()) as T;
};

/** What a public API says about one account. `proof` lists the fields only its owner can edit. */
export interface Reading { externalId: string; handle: string; value: number; proof: (string | null | undefined)[]; data?: Prisma.InputJsonObject }

interface Repo { fork: boolean; pushed_at: string; stargazers_count: number }
export async function readGithub(user: { id: number; login: string; bio?: string | null; name?: string | null; company?: string | null }, headers: Record<string, string>): Promise<Reading> {
  const repos = (await getJson<Repo[]>(`${env.GITHUB_API_URL}/users/${encodeURIComponent(user.login)}/repos?type=owner&sort=pushed&per_page=100`, { headers })).filter((r) => !r.fork);
  const stars = repos.reduce((n, r) => n + r.stargazers_count, 0);
  const active = repos.filter((r) => Date.now() - Date.parse(r.pushed_at) < 365 * 86_400_000).length;
  return { externalId: String(user.id), handle: user.login, value: stars + active * 5, proof: [user.bio, user.name, user.company], data: { stars, active, repos: repos.length } };
}

/** Official, public APIs only. Everything else goes to a mentor. */
const READERS: Record<string, (handle: string) => Promise<Reading | null>> = {
  async github(h) {
    // The app's own key raises GitHub's hourly limit when one is set. Otherwise 60 requests an hour are allowed.
    const headers: Record<string, string> = features.github ? { authorization: `Basic ${Buffer.from(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`).toString("base64")}` } : {};
    return readGithub(await getJson(`${env.GITHUB_API_URL}/users/${encodeURIComponent(h)}`, { headers }), headers);
  },
  async codeforces(h) {
    const u = (await getJson<{ result: { handle: string; organization?: string; firstName?: string; lastName?: string; rating?: number }[] }>(`${env.CODEFORCES_API_URL}/user.info?handles=${encodeURIComponent(h)}`)).result[0];
    return u ? { externalId: u.handle.toLowerCase(), handle: u.handle, value: u.rating ?? 0, proof: [u.organization, u.firstName, u.lastName] } : null;
  },
  async codewars(h) {
    const u = await getJson<{ id?: string; username: string; name?: string | null; clan?: string | null; honor: number }>(`${env.CODEWARS_API_URL}/users/${encodeURIComponent(h)}`);
    return { externalId: u.id ?? u.username.toLowerCase(), handle: u.username, value: u.honor, proof: [u.clan, u.name] };
  },
  async stackoverflow(h) {
    const u = (await getJson<{ items: { user_id: number; display_name: string; reputation: number; location?: string }[] }>(`${env.STACKEXCHANGE_API_URL}/users/${encodeURIComponent(h)}?site=stackoverflow`)).items[0];
    return u ? { externalId: String(u.user_id), handle: String(u.user_id), value: u.reputation, proof: [u.location, u.display_name], data: { label: u.display_name } } : null;
  },
  async dev(h) {
    const u = await getJson<{ id: number; username: string; summary?: string | null; location?: string | null }>(`${env.DEV_API_URL}/users/by_username?url=${encodeURIComponent(h)}`);
    const posts = await getJson<{ public_reactions_count: number }[]>(`${env.DEV_API_URL}/articles?username=${encodeURIComponent(h)}&per_page=1000`);
    return { externalId: String(u.id), handle: u.username, value: posts.reduce((n, p) => n + p.public_reactions_count, 0), proof: [u.summary, u.location], data: { posts: posts.length } };
  },
};

export async function readAccount(provider: string, handle: string): Promise<Reading> {
  const name = platformById(provider)!.name;
  const missing = new ApiError(400, "INVALID", "Check the highlighted fields.", { handle: `${name} has no account with this name` });
  const found = await READERS[provider]!(handle).catch((e: Error & { status?: number }) => {
    // Codeforces answers 400 for an unknown handle, the others 404.
    if (e.status === 404 || (e.status === 400 && provider === "codeforces")) throw missing;
    if (e.status === 403 || e.status === 429) throw new ApiError(502, "UPSTREAM", `${name} is limiting requests right now. Try again in an hour.`);
    throw new ApiError(502, "UPSTREAM", `${name} did not answer. Try again in a minute.`);
  });
  if (!found) throw missing;
  return found;
}

export async function assertFree(userId: string, provider: string, externalId: string) {
  const taken = await db.connectedAccount.findUnique({ where: { provider_externalId: { provider, externalId } } });
  if (taken && taken.userId !== userId) throw conflict("This account is already connected to another profile.");
}
export async function saveAccount(userId: string, provider: string, r: Omit<Reading, "proof">, checkedBy: string | null = null) {
  await assertFree(userId, provider, r.externalId);
  const values = { externalId: r.externalId, handle: r.handle, value: r.value, checkedBy, data: r.data ?? {}, refreshedAt: new Date() };
  await db.connectedAccount.upsert({ where: { userId_provider: { userId, provider } }, create: { userId, provider, ...values }, update: values });
  await recomputeScore(userId);
}

/** Once a day per account, slowly, so no platform is hit in bursts. */
export async function refreshAccounts(pause = 2100) {
  const stale = await db.connectedAccount.findMany({ where: { checkedBy: null, provider: { in: Object.keys(READERS) }, refreshedAt: { lt: new Date(Date.now() - 86_400_000) }, user: { isSample: false, suspendedAt: null } }, orderBy: { refreshedAt: "asc" }, take: 40 });
  for (const a of stale) {
    try {
      const r = await readAccount(a.provider, a.handle);
      // A renamed account frees its old name for someone else, so the lasting ID has to match.
      if (r.externalId === a.externalId) await saveAccount(a.userId, a.provider, r);
    } catch (e) {
      console.warn(`Could not refresh ${a.provider}/${a.handle}:`, e instanceof Error ? e.message : e);
    }
    await new Promise((ok) => setTimeout(ok, pause));
  }
  return stale.length;
}

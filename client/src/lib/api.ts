import type { Me } from "./types";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields: Record<string, string> = {}) {
    super(message);
  }
}
export const COOKIES_BLOCKED = "cookies-blocked";
let csrf = "";
interface Session { csrf: string; user: Me | null; session?: string }

// Set only when the server runs with HEADER_SESSIONS, for previews inside a frame that blocks cookies.
const KEY = "rk-session";
let held: string | null = null;
try { held = sessionStorage.getItem(KEY); } catch { /* Storage is blocked too, so the login lasts until a reload. */ }
const hold = (token: string) => {
  held = token;
  try { sessionStorage.setItem(KEY, token); } catch { /* As above. */ }
};
const sessionHeader = (): Record<string, string> => (held === null ? {} : { "x-rk-session": held });

const remember = <T>(data: T) => {
  const token = (data as { csrf?: string } | null)?.csrf;
  if (token) csrf = token;
  const session = (data as { session?: string } | null)?.session;
  if (session !== undefined) hold(session);
  return data;
};

async function call<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  const form = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method, credentials: "same-origin",
      headers: { ...sessionHeader(), ...(method !== "GET" && { "x-csrf-token": csrf }), ...(body !== undefined && !form && { "content-type": "application/json" }) },
      body: form ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "OFFLINE", "Cannot reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (res.ok) return remember(data as T);
  const e = data?.error;
  // Another tab logged in or out: pick up the new token and try once more.
  if ((e?.code === "CSRF" || e?.code === "COOKIES") && retry) {
    await call<Session>("GET", "/auth/me");
    return call<T>(method, path, body, false);
  }
  if (e?.code === "COOKIES") dispatchEvent(new Event(COOKIES_BLOCKED));
  throw new ApiError(res.status, e?.code ?? "SERVER", e?.message ?? "Something broke on our side. Try again.", e?.fields);
}
/** Fetched rather than linked, so it works without cookies and a failure can be shown. */
export async function download(path: string, name: string) {
  const res = await fetch(`/api${path}`, { credentials: "same-origin", headers: sessionHeader() }).catch(() => null);
  if (!res?.ok) throw new ApiError(res?.status ?? 0, "DOWNLOAD", (await res?.json().catch(() => null))?.error?.message ?? "The download failed. Try again.");
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const api = {
  get: <T>(path: string) => call<T>("GET", path),
  post: <T = unknown>(path: string, body?: unknown) => call<T>("POST", path, body),
  put: <T = unknown>(path: string, body?: unknown) => call<T>("PUT", path, body),
  patch: <T = unknown>(path: string, body?: unknown) => call<T>("PATCH", path, body),
  del: <T = unknown>(path: string) => call<T>("DELETE", path),
};
export type { Session };
export const query = (params: Record<string, string | number | undefined | null | false>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
};

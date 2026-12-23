import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { parse } from "cookie";
import type { CookieOptions, Request, RequestHandler, Response } from "express";
import type { Prisma, Role, TokenKind, User } from "../generated/client";
import { db } from "./db";
import { env } from "./env";
import { ApiError, forbidden } from "./http";

declare module "express-serve-static-core" {
  interface Request {
    user?: User;
    sessionHash?: string;
    sessionToken?: string;
  }
}

/** Preview only (HEADER_SESSIONS): carries the session when a frame blocks every cookie. */
export const SESSION_HEADER = "x-rk-session";
const DAY = 86_400_000;
const SESSION_DAYS = 30;
export const sha = (v: string) => createHash("sha256").update(v).digest("hex");
export const randomToken = () => randomBytes(32).toString("base64url");

// Argon2id with the OWASP baseline: 19 MiB, 2 passes, 1 lane.
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
export const hashPassword = (p: string) => hash(p, ARGON);
const dummy = hashPassword(randomToken());
export async function checkPassword(stored: string | undefined, given: string) {
  try {
    return (await verify(stored ?? (await dummy), given)) && !!stored;
  } catch {
    return false;
  }
}

const secure = env.APP_URL.startsWith("https://");
const embedded = secure && env.EMBED_ORIGINS !== "";
const cookieBase: CookieOptions = { httpOnly: true, secure, path: "/", sameSite: embedded ? "none" : "lax", ...(embedded && { partitioned: true }) };

export async function startSession(req: Request, res: Response, userId: string) {
  if (req.sessionHash) await db.session.deleteMany({ where: { tokenHash: req.sessionHash } });
  const token = randomToken();
  await db.session.create({ data: { userId, tokenHash: sha(token), expiresAt: new Date(Date.now() + SESSION_DAYS * DAY) } });
  res.cookie("rk_session", token, { ...cookieBase, maxAge: SESSION_DAYS * DAY });
  req.sessionHash = sha(token);
  req.sessionToken = token;
}
export async function endSession(req: Request, res: Response) {
  if (req.sessionHash) await db.session.deleteMany({ where: { tokenHash: req.sessionHash } });
  req.sessionHash = undefined;
  req.sessionToken = undefined;
  res.clearCookie("rk_session", cookieBase);
}

export const loadUser: RequestHandler = async (req, _res, next) => {
  req.cookies = parse(req.headers.cookie ?? "");
  const token = (env.HEADER_SESSIONS && req.get(SESSION_HEADER)) || req.cookies.rk_session;
  if (token) {
    const session = await db.session.findUnique({ where: { tokenHash: sha(token) }, include: { user: true } });
    if (session && session.expiresAt > new Date() && !session.user.suspendedAt && !(session.user.isDemo && !env.ENABLE_DEMO)) {
      req.user = session.user;
      req.sessionHash = session.tokenHash;
      req.sessionToken = token;
    }
  }
  next();
};

/** Signed double-submit token, bound to the session so it changes at login. */
export function csrfToken(req: Request, res: Response) {
  let seed = req.cookies.rk_csrf;
  if (!seed || seed.length < 32) {
    seed = randomToken();
    req.cookies.rk_csrf = seed;
    res.cookie("rk_csrf", seed, { ...cookieBase, maxAge: 365 * DAY });
  }
  return createHmac("sha256", env.SESSION_SECRET).update(`${seed}:${req.sessionHash ?? ""}`).digest("base64url");
}
export const csrfGuard: RequestHandler = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  // Other sites cannot send a custom header here without CORS approval, which we never give.
  if (env.HEADER_SESSIONS && req.get(SESSION_HEADER) !== undefined) return next();
  if (!req.cookies.rk_csrf) throw new ApiError(403, "COOKIES", "Your browser is blocking the cookies this site needs to log you in.");
  // Some browsers send "null" for privacy. The signed token still has to match, and other sites cannot read it.
  const origin = req.headers.origin === "null" ? undefined : req.headers.origin;
  const given = Buffer.from(req.get("x-csrf-token") ?? "");
  const expected = Buffer.from(csrfToken(req, res));
  const tokenOk = given.length === expected.length && timingSafeEqual(given, expected);
  if (!tokenOk || (origin && origin !== new URL(env.APP_URL).origin)) throw new ApiError(403, "CSRF", "Your session changed. Reload the page and try again.");
  next();
};

export const requireUser: RequestHandler = (req, _res, next) => {
  if (!req.user) throw new ApiError(401, "SIGNED_OUT", "Log in to continue.");
  next();
};
/** Signed in and through onboarding, so a username always exists. */
export const requireMember: RequestHandler = (req, _res, next) => {
  if (!req.user) throw new ApiError(401, "SIGNED_OUT", "Log in to continue.");
  if (!req.user.onboardedAt) throw new ApiError(403, "ONBOARDING", "Finish setting up your profile first.");
  next();
};
export const requireRole = (...roles: Role[]): RequestHandler => (req, _res, next) => {
  if (!req.user) throw new ApiError(401, "SIGNED_OUT", "Log in to continue.");
  if (req.user.isDemo || !roles.includes(req.user.role)) throw forbidden();
  next();
};
export const noDemo: RequestHandler = (req, _res, next) => {
  if (req.user?.isDemo) throw new ApiError(403, "DEMO", "This is switched off in the demo account. Create a free account to use it.");
  next();
};
/** Sample and real accounts never interact. */
export function sameWorld(viewer: { isSample: boolean }, target: { isSample: boolean }) {
  if (viewer.isSample !== target.isSample)
    throw new ApiError(403, "SAMPLE", target.isSample ? "This is a sample profile, so it cannot be contacted or invited." : "The demo account only works with sample profiles.");
}

export async function issueToken(kind: TokenKind, userId: string, minutes: number, data?: Prisma.InputJsonValue) {
  const token = randomToken();
  await db.$transaction([
    db.token.deleteMany({ where: { kind, userId } }),
    db.token.create({ data: { kind, userId, hash: sha(token), data, expiresAt: new Date(Date.now() + minutes * 60_000) } }),
  ]);
  return token;
}
/** Single use: the delete is the claim, so two requests cannot both succeed. */
export async function claimToken(kind: TokenKind, token: string) {
  const row = await db.token.findUnique({ where: { hash: sha(token) }, include: { user: true } });
  if (!row || row.kind !== kind) return null;
  const { count } = await db.token.deleteMany({ where: { id: row.id } });
  return count === 1 && row.expiresAt > new Date() && !row.user.suspendedAt ? row : null;
}

export const audit = (actorId: string | null, action: string, target: string, detail = "") =>
  db.auditLog.create({ data: { actorId, action, target, detail } });

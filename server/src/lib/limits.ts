import { rateLimit, type RateLimitRequestHandler } from "express-rate-limit";

const make = (minutes: number, limit: number) =>
  rateLimit({
    windowMs: minutes * 60_000, limit, standardHeaders: "draft-8", legacyHeaders: false,
    handler: (_req, res) => void res.status(429).json({ error: { code: "RATE_LIMIT", message: "Too many attempts. Wait a few minutes and try again." } }),
  });
export interface Limits { api: RateLimitRequestHandler; auth: RateLimitRequestHandler; heavy: RateLimitRequestHandler; contact: RateLimitRequestHandler }
/** Counters are kept in memory, per process. */
export const createLimits = (scale = 1): Limits => ({
  api: make(1, 300 * scale),
  auth: make(15, 20 * scale),
  heavy: make(1, 40 * scale),
  contact: make(60, 5 * scale),
});

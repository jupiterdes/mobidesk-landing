import express from "express";
import helmet from "helmet";
import { join } from "node:path";
import { csrfGuard, loadUser } from "./lib/auth";
import { env } from "./lib/env";
import { apiNotFound, errorHandler } from "./lib/http";
import { createLimits } from "./lib/limits";
import { page } from "./lib/page";
import { authRoutes } from "./routes/auth";
import { challengeRoutes } from "./routes/challenges";
import { connectRoutes } from "./routes/connect";
import { meRoutes } from "./routes/me";
import { projectRoutes } from "./routes/projects";
import { publicRoutes } from "./routes/public";
import { adminRoutes, mentorRoutes } from "./routes/staff";
import { teamRoutes } from "./routes/teams";

export function createApp({ limitScale = 1 } = {}) {
  const app = express();
  const limits = createLimits(limitScale);
  const https = env.APP_URL.startsWith("https://");
  const ancestors = env.EMBED_ORIGINS.split(/\s+/).filter(Boolean);
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(
    helmet({
      frameguard: ancestors.length ? false : { action: "deny" },
      // Not "no-referrer": that makes some browsers hide the origin the CSRF check reads.
      referrerPolicy: { policy: "same-origin" },
      strictTransportSecurity: https,
      crossOriginResourcePolicy: { policy: "same-origin" },
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"], baseUri: ["'none'"], objectSrc: ["'none'"], formAction: ["'self'"], frameAncestors: ancestors.length ? ["'self'", ...ancestors] : ["'none'"],
          imgSrc: ["'self'", "data:", "blob:"], fontSrc: ["'self'"], styleSrc: ["'self'"], scriptSrc: ["'self'"], connectSrc: ["'self'"],
          ...(https && { upgradeInsecureRequests: [] }),
        },
      },
    }),
  );

  const api = express.Router();
  api.use(limits.api, (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
  // Uptime checks must not depend on sessions or the database.
  api.get("/ping", (_req, res) => void res.json({ message: "pong" }));
  api.use(express.json({ limit: "100kb" }));
  const main = express.Router();
  main.use(loadUser, csrfGuard);
  main.use("/auth", authRoutes(limits));
  main.use("/me", meRoutes(limits));
  main.use("/connect", connectRoutes(limits));
  main.use("/projects", projectRoutes(limits));
  main.use("/teams", teamRoutes());
  main.use("/challenges", challengeRoutes());
  main.use("/mentor", mentorRoutes());
  main.use("/admin", adminRoutes());
  const open = publicRoutes(limits);
  api.use((req, res, next) => (req.path === "/health" ? open(req, res, next) : main(req, res, next)));
  main.use(open, apiNotFound);
  app.use("/api", api);

  app.use("/uploads", express.static(env.UPLOAD_DIR, { immutable: true, maxAge: "1y", index: false, dotfiles: "deny" }));
  app.use("/uploads", (_req, res) => void res.status(404).type("text").send("Not found"));
  app.use("/assets", express.static(join(env.CLIENT_DIR, "assets"), { maxAge: "1y", index: false }));
  app.use(express.static(env.CLIENT_DIR, { index: false, maxAge: "1h" }));
  app.get(/.*/, loadUser, page);
  app.use(errorHandler);
  return app;
}

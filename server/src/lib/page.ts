import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RequestHandler } from "express";
import { BRAND, esc } from "../../../shared/brand";
import { db } from "./db";
import { env } from "./env";
import { buildProfile } from "./view";

const KNOWN = /^\/(signup|login|forgot|reset|verify|onboarding|dashboard|accounts|rank|settings|mentor|admin|credits|teams(\/[\w-]+)?|challenges(\/[\w-]+)?|recruiters(\/confirm)?|leaderboard(\/(developers|designers))?|projects\/new|p\/[\w-]+(\/edit)?|u\/[\w-]+)?\/?$/;
const DEFAULT = "College developers and designers show their work, earn a rank from verified proof and find teammates.";
let template: Promise<string> | null = null;

/** Serves the app with real titles and share images, because link previews do not run JavaScript. */
export const page: RequestHandler = async (req, res) => {
  template ??= readFile(join(env.CLIENT_DIR, "index.html"), "utf8");
  const html = await template.catch(() => ((template = null), null));
  if (!html) return void res.status(503).type("text").send("The client is not built. Run `npm run build`.");
  let title = `${BRAND}: all your ranks in one place`;
  let about = DEFAULT;
  let image = "/og.png";
  let status = KNOWN.test(req.path) ? 200 : 404;
  const [, kind, id = ""] = req.path.split("/");
  if (kind === "u" && id) {
    const p = await buildProfile(id, req.user);
    if (p) {
      title = `${p.user.name}, ${p.standing.tier.name} | ${BRAND}`;
      about = `${p.user.isSample ? "Sample profile. " : ""}${p.user.headline || `${p.user.track === "DEVELOPER" ? "Developer" : "Designer"} on ${BRAND}`}. ${p.standing.score} points in ${p.standing.season}.`;
      image = `/api/u/${p.user.username}/card.png?shape=og`;
    } else status = 404;
  } else if (kind === "p" && id && req.path.split("/").length === 3) {
    const p = await db.project.findFirst({ where: { id, status: "PUBLISHED", hiddenAt: null, owner: { visibility: "PUBLIC", suspendedAt: null } }, include: { owner: true } });
    if (p) {
      title = `${p.title} by ${p.owner.name} | ${BRAND}`;
      about = p.summary;
      image = `/api/u/${p.owner.username}/card.png?shape=og`;
    } else if (!req.user) status = 404;
  }
  const url = env.APP_URL + req.path;
  const tag = (attr: string, name: string, value: string) => `<meta ${attr}="${name}" content="${esc(value)}">`;
  const head = [
    `<title>${esc(title)}</title>`, tag("name", "description", about), `<link rel="canonical" href="${esc(url)}">`,
    tag("property", "og:title", title), tag("property", "og:description", about), tag("property", "og:url", url), tag("property", "og:site_name", BRAND), tag("property", "og:type", kind === "u" ? "profile" : "website"),
    tag("property", "og:image", env.APP_URL + image), tag("property", "og:image:width", "1200"), tag("property", "og:image:height", "630"), tag("name", "twitter:card", "summary_large_image"),
  ].join("\n    ");
  res.status(status).set("Cache-Control", "no-cache").type("html").send(html.replace(/<!--head-->[\s\S]*<!--\/head-->/, () => head));
};

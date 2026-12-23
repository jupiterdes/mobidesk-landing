import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import * as fontkit from "fontkit";
import sharp from "sharp";
import { bannerPhoto } from "../../../shared/banners";
import { BRAND, C, esc, LOGO_ART } from "../../../shared/brand";
import { platformById, showValue } from "../../../shared/platforms";
import { LOGOS } from "../../../shared/logos";
import { levelPhoto } from "../../../shared/ranks";
import { env } from "./env";
import { localFile } from "./upload";
import type { Profile } from "./view";

// src/lib in development, dist in production.
const here = dirname(fileURLToPath(import.meta.url));
export const FONT_DIR = join(here, here.endsWith("dist") ? "../assets/fonts" : "../../assets/fonts");
const fontFiles = readdirSync(FONT_DIR).filter((f) => f.endsWith(".ttf")).map((f) => join(FONT_DIR, f));

// The same photos the site uses. Read once, because every card needs them.
const SPACE = join(here, here.endsWith("dist") ? "../../client/public/space" : "../../../client/public/space");
const cache = new Map<string, string>();
const photo = (file: string) => cache.get(file) ?? cache.set(file, `data:image/jpeg;base64,${readFileSync(join(SPACE, file)).toString("base64")}`).get(file)!;
const level = (id: string, x: number, y: number, size: number) => `<clipPath id="lv"><circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size / 2}"/></clipPath><image clip-path="url(#lv)" x="${x}" y="${y}" width="${size}" height="${size}" href="${photo(levelPhoto(id))}"/>`;
/** The banner photo, dissolving into black towards the bottom. */
const banner = (id: string, w: number, h: number) => `<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="${C.void}" stop-opacity="0"/><stop offset="1" stop-color="${C.void}"/></linearGradient></defs><image width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" href="${photo(bannerPhoto(id))}"/><rect width="${w}" height="${h + 1}" fill="url(#fade)"/>`;

const FACES = { head: ["Onest", "Onest-600.ttf"], body: ["Onest", "Onest-400.ttf"], bold: ["Onest", "Onest-600.ttf"] } as const;
type Face = keyof typeof FACES;
const loaded = Object.fromEntries(Object.entries(FACES).map(([k, [, file]]) => [k, fontkit.create(readFileSync(join(FONT_DIR, file))) as fontkit.Font])) as Record<Face, fontkit.Font>;
const widthOf = (s: string, size: number, face: Face) => (loaded[face].layout(s).advanceWidth / loaded[face].unitsPerEm) * size;

/** One line of text that shrinks to 70%, then truncates, to stay inside `max`. */
function line(x: number, y: number, raw: string, size: number, face: Face, fill: string, max = 9999, anchor = "start") {
  let s = raw.trim();
  const w = widthOf(s, size, face);
  if (w > max) size = Math.max(size * 0.7, (size * max) / w);
  while (s.length > 1 && widthOf(s, size, face) > max) s = `${s.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
  return `<text x="${x}" y="${y}" font-family="${FACES[face][0]}" font-weight="${face === "body" ? 400 : 600}" font-size="${size.toFixed(1)}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`;
}
const render = (svg: string) => new Resvg(svg, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Onest" } });

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
async function avatar(url: string | null, name: string, x: number, y: number, s: number) {
  const r = s / 2;
  const file = url && localFile(url);
  const png = file ? await sharp(file).resize(s * 2, s * 2, { fit: "cover" }).png().toBuffer().catch(() => null) : null;
  return `<clipPath id="av"><circle cx="${x + r}" cy="${y + r}" r="${r}"/></clipPath><circle cx="${x + r}" cy="${y + r}" r="${r + 8}" fill="${C.void}"/><circle cx="${x + r}" cy="${y + r}" r="${r}" fill="${C.line}"/>${png
    ? `<image clip-path="url(#av)" x="${x}" y="${y}" width="${s}" height="${s}" href="data:image/png;base64,${png.toString("base64")}"/>`
    : line(x + r, y + s * 0.62, initials(name), s * 0.34, "head", C.star, s - 24, "middle")}`;
}
const place = (art: string, x: number, y: number, size: number, box = 96) => `<g transform="translate(${x} ${y}) scale(${size / box})">${art}</g>`;
const brand = (x: number, y: number, size: number) => place(LOGO_ART, x, y, size, 40) + line(x + size * 1.3, y + size * 0.72, BRAND, size * 0.62, "head", C.star);

/** Each connected platform as its logo and number, as many as fit. */
function platforms(accounts: Profile["accounts"], x: number, y: number, max: number) {
  let at = x;
  return accounts.map((a) => {
    const value = showValue(platformById(a.provider)!, a.value), logo = LOGOS[a.provider]!;
    const w = 42 + widthOf(value, 24, "bold") + 30;
    if (at + w > x + max) return "";
    const out = `<path transform="translate(${at} ${y - 15}) scale(1.25)" fill="${logo.color}" d="${logo.path}"/>${line(at + 42, y + 8, value, 24, "bold", C.star)}`;
    at += w;
    return out;
  }).join("");
}
const skillBars = (skills: Profile["skills"], x: number, y: number, w: number) =>
  [...skills].sort((a, b) => b.level - a.level).slice(0, 3).map((s, i) => {
    const each = (w - 48) / 3, left = x + i * (each + 24);
    return line(left, y, s.name, 21, "body", C.star, each - 40) + line(left + each, y, String(s.level), 21, "bold", C.star, 40, "end") +
      `<rect x="${left}" y="${y + 12}" width="${each}" height="5" rx="2.5" fill="${C.line}"/><rect x="${left}" y="${y + 12}" width="${(each * s.level) / 100}" height="5" rx="2.5" fill="${C.star}"/>`;
  }).join("");

export async function playerCard(p: Profile, shape: "landscape" | "portrait" | "og") {
  const { user, standing: st } = p;
  const best = p.highlights[0] ?? p.projects.find((x) => x.verified) ?? p.projects[0];
  const meta = [user.college, user.batch && `Batch ${user.batch}`].filter(Boolean).join(", ");
  const role = user.headline || (user.track === "DEVELOPER" ? "Developer" : "Designer");
  const position = st.rank ? `#${st.rank.position} of ${st.rank.total}` : "Unlisted";
  const link = `${new URL(env.APP_URL).host}/u/${user.username}`;
  const proof = best?.verified ? `Verified by ${best.verified.by}` : best ? "Self-reported" : "";
  let W: number, H: number, art: string;
  if (shape === "portrait") {
    [W, H] = [900, 1200];
    art = `${banner(user.banner, 900, 300)}
      ${await avatar(user.avatar, user.name, 56, 150, 200)}
      ${line(56, 440, user.name, 62, "head", C.star, 788)}
      ${line(56, 488, role, 30, "body", C.star, 788)}
      ${line(56, 528, meta, 26, "body", C.dust, 788)}
      <rect x="56" y="566" width="788" height="248" rx="28" fill="${C.panel}"/>
      ${level(st.tier.id, 92, 598, 184)}
      ${line(318, 668, st.tier.name, 54, "head", C.star, 490)}
      ${line(318, 718, `${st.score} points`, 34, "bold", C.sun)}
      ${line(318, 760, `${position}, ${st.season}`, 25, "body", C.dust, 490)}
      ${platforms(p.accounts, 56, 868, 788)}
      ${skillBars(p.skills, 56, 950, 788)}
      ${line(56, 1022, "Best project", 22, "body", C.dust)}${line(56, 1062, best?.title ?? "None yet", 32, "bold", C.star, 500)}${line(844, 1062, proof, 22, "body", best?.verified ? C.aurora : C.dust, 280, "end")}
      <path d="M56 1100 H844" stroke="${C.line}" stroke-width="2"/>
      ${brand(56, 1124, 42)}${line(844, 1154, link, 22, "body", C.dust, 480, "end")}`;
  } else {
    [W, H] = [1200, shape === "og" ? 630 : 675];
    const d = shape === "og" ? 0 : 22;
    art = `${banner(user.banner, 1200, 300)}
      ${await avatar(user.avatar, user.name, 56, 76, 148)}
      ${line(56, 290 + d, user.name, 52, "head", C.star, 700)}
      ${line(56, 332 + d, role, 26, "body", C.star, 700)}
      ${line(56, 366 + d, meta, 23, "body", C.dust, 700)}
      ${platforms(p.accounts, 56, 412 + d, 700)}
      ${skillBars(p.skills, 56, 474 + d, 700)}
      ${line(56, 530 + d, best ? `Best project: ${best.title}` : "No project published yet", 23, "bold", C.star, 450)}${line(756, 530 + d, proof, 20, "body", best?.verified ? C.aurora : C.dust, 230, "end")}
      <rect x="820" y="200" width="324" height="${344 + d}" rx="28" fill="${C.panel}"/>
      ${level(st.tier.id, 902, 226 + d / 2, 160)}
      ${line(982, 436 + d / 2, st.tier.name, 40, "head", C.star, 290, "middle")}
      ${line(982, 476 + d / 2, `${st.score} points`, 28, "bold", C.sun, 290, "middle")}
      ${line(982, 512 + d / 2, `${position}, ${st.season}`, 21, "body", C.dust, 290, "middle")}
      ${brand(56, H - 60, 36)}${line(1144, H - 34, link, 21, "body", C.dust, 560, "end")}`;
  }
  const label = user.isSample ? `<rect x="${W - 186}" y="24" width="162" height="42" rx="21" fill="${C.star}"/>${line(W - 105, 53, "Sample data", 22, "bold", C.void, 150, "middle")}` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${C.void}"/>${art}${label}</svg>`;
  return Buffer.from(render(svg).render().asPng());
}

/** README badge. Text becomes outlines, because GitHub blocks fonts inside SVG images. */
export function badge(p: Profile) {
  const { standing: st, user } = p;
  const right = `${st.score} pts${st.rank ? `  #${st.rank.position}` : ""}${user.isSample ? "  sample" : ""}`;
  const a = 42 + widthOf(st.tier.name, 14, "head") + 14;
  const w = Math.ceil(a + widthOf(right, 15, "bold") + 28);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="36" viewBox="0 0 ${w} 36"><rect width="${w}" height="36" rx="18" fill="${C.void}"/><path d="M${a} 0 H${w - 18} A18 18 0 0 1 ${w - 18} 36 H${a} Z" fill="${C.sun}"/>${place(LOGO_ART, 9, 5, 26, 40)}${line(43, 23, st.tier.name, 14, "head", C.star)}${line(a + 12, 23.5, right, 15, "bold", C.void)}</svg>`;
  const title = `${BRAND}: ${user.name}, ${st.tier.name}, ${st.score} points${user.isSample ? " (sample data)" : ""}`;
  return render(svg).toString().replace(/<svg([^>]*)>/, `<svg$1 role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>`);
}

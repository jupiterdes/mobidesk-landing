import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import * as fontkit from "fontkit";
import sharp from "sharp";
import { bannerArt } from "../../../shared/banners";
import { BRAND, C, esc, LOGO_PATHS } from "../../../shared/brand";
import { emblemArt } from "../../../shared/ranks";
import { env } from "./env";
import { localFile } from "./upload";
import type { Profile } from "./view";

// src/lib in development, dist in production.
const here = dirname(fileURLToPath(import.meta.url));
export const FONT_DIR = join(here, here.endsWith("dist") ? "../assets/fonts" : "../../assets/fonts");
const fontFiles = readdirSync(FONT_DIR).filter((f) => f.endsWith(".ttf")).map((f) => join(FONT_DIR, f));

const FACES = { head: ["Teko SemiBold", "Teko-600.ttf"], label: ["Barlow Condensed SemiBold", "BarlowCondensed-600.ttf"], body: ["Barlow", "Barlow-400.ttf"], bold: ["Barlow SemiBold", "Barlow-600.ttf"] } as const;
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
const render = (svg: string) => new Resvg(svg, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Barlow" } });

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
async function avatar(url: string | null, name: string, x: number, y: number, s: number) {
  const cut = `M${x} ${y} H${x + s - 22} L${x + s} ${y + 22} V${y + s} H${x} Z`;
  const file = url && localFile(url);
  const png = file ? await sharp(file).resize(s * 2, s * 2, { fit: "cover" }).png().toBuffer().catch(() => null) : null;
  return `<clipPath id="av"><path d="${cut}"/></clipPath><path d="${cut}" fill="${C.panel}" stroke="${C.bone}" stroke-width="6"/>${png
    ? `<image clip-path="url(#av)" x="${x}" y="${y}" width="${s}" height="${s}" href="data:image/png;base64,${png.toString("base64")}"/>`
    : line(x + s / 2, y + s * 0.68, initials(name), s * 0.56, "head", C.bone, s - 16, "middle")}`;
}
const place = (art: string, x: number, y: number, size: number, box = 96) => `<g transform="translate(${x} ${y}) scale(${size / box})">${art}</g>`;
const brand = (x: number, y: number, size: number) =>
  place(LOGO_PATHS.map((p) => `<path d="${p.d}" fill="${p.fill}"/>`).join(""), x, y, size, 40) + line(x + size * 1.05, y + size * 0.95, BRAND.toUpperCase(), size * 1.2, "head", C.bone);

const skillBars = (skills: Profile["skills"], x: number, y: number, w: number, gap: number) =>
  [...skills].sort((a, b) => b.level - a.level).slice(0, 3).map((s, i) => {
    const top = y + i * gap;
    return line(x, top, s.name, 26, "label", C.bone, w - 70) + line(x + w, top, String(s.level), 30, "head", C.bone, 60, "end") +
      `<path d="M${x} ${top + 12} H${x + w} V${top + 20} H${x} Z" fill="#2A3947"/><path d="M${x} ${top + 12} H${x + (w * s.level) / 100} V${top + 20} H${x} Z" fill="${i ? C.bone : C.red}"/>`;
  }).join("");

export async function playerCard(p: Profile, shape: "landscape" | "portrait" | "og") {
  const { user, standing: st } = p;
  const best = p.highlights[0] ?? p.projects.find((x) => x.verified) ?? p.projects[0];
  const meta = [user.college, user.batch && `Batch ${user.batch}`].filter(Boolean).join("  /  ");
  const role = user.track === "DEVELOPER" ? "Developer" : "Designer";
  const position = st.rank ? `#${st.rank.position} of ${st.rank.total}` : "Unlisted";
  const sample = user.isSample ? "Sample data" : "";
  const link = `${new URL(env.APP_URL).host}/u/${user.username}`;
  let W: number, H: number, art: string;
  if (shape === "portrait") {
    [W, H] = [900, 1200];
    art = `<svg x="0" y="0" width="900" height="300" viewBox="0 0 1200 400">${bannerArt(user.banner)}</svg><path d="M0 298 H900" stroke="${C.red}" stroke-width="4"/>
      ${await avatar(user.avatar, user.name, 56, 200, 190)}
      ${line(56, 486, user.name.toUpperCase(), 112, "head", C.bone, 788)}
      ${line(56, 528, `${role}${user.headline ? `  /  ${user.headline}` : ""}`, 30, "label", C.red, 788)}
      ${line(56, 570, meta, 26, "body", C.grey, 788)}
      <path d="M56 604 H844" stroke="#2A3947" stroke-width="2"/>
      ${place(emblemArt(st.tier.id), 56, 640, 230)}
      ${line(330, 720, st.tier.name.toUpperCase(), 92, "head", C.bone, 510)}
      ${line(330, 772, `${st.score} points`, 38, "label", C.red)}
      ${line(330, 816, `${position}, ${st.season}`, 28, "label", C.grey, 510)}
      ${skillBars(p.skills, 56, 930, 370, 58)}
      <path d="M470 906 H820 L844 930 V1064 H470 Z" fill="${C.panel}"/>
      ${line(494, 944, "Best project", 24, "label", C.grey)}${line(494, 992, best?.title.toUpperCase() ?? "NONE YET", 48, "head", C.bone, 326)}
      ${line(494, 1036, best?.verified ? `Verified by ${best.verified.by}` : best ? "Self-reported" : "", 24, "label", best?.verified ? C.teal : C.grey, 326)}
      ${brand(56, 1124, 34)}${line(844, 1154, link, 24, "label", C.grey, 480, "end")}`;
  } else {
    [W, H] = [1200, shape === "og" ? 630 : 675];
    const d = shape === "og" ? 0 : 30;
    art = `<svg x="0" y="0" width="1200" height="200" viewBox="0 0 1200 200">${bannerArt(user.banner)}</svg><path d="M0 199 H1200" stroke="${C.red}" stroke-width="4"/>
      ${await avatar(user.avatar, user.name, 56, 84, 170)}
      ${line(56, 346 + d / 2, user.name.toUpperCase(), 100, "head", C.bone, 690)}
      ${line(56, 384 + d / 2, `${role}${user.headline ? `  /  ${user.headline}` : ""}`, 28, "label", C.red, 690)}
      ${line(56, 420 + d / 2, meta, 24, "body", C.grey, 690)}
      ${skillBars(p.skills, 56, 462 + d, 320, 47)}
      <path d="M420 ${446 + d} H722 L746 ${470 + d} V${566 + d} H420 Z" fill="${C.panel}"/>
      ${line(442, 478 + d, "Best project", 22, "label", C.grey)}${line(442, 520 + d, best?.title.toUpperCase() ?? "NONE YET", 42, "head", C.bone, 284)}
      ${line(442, 550 + d, best?.verified ? `Verified by ${best.verified.by}` : best ? "Self-reported" : "", 21, "label", best?.verified ? C.teal : C.grey, 284)}
      <path d="M796 236 V${590 + d}" stroke="#2A3947" stroke-width="2"/>
      ${place(emblemArt(st.tier.id), 895, 224 + d / 2, 190)}
      ${line(990, 490 + d / 2, st.tier.name.toUpperCase(), 84, "head", C.bone, 340, "middle")}
      ${line(990, 526 + d / 2, `${st.score} points`, 32, "label", C.red, 340, "middle")}
      ${line(990, 560 + d / 2, `${position}, ${st.season}`, 24, "label", C.grey, 340, "middle")}
      ${brand(56, H - 42, 26)}${line(1144, H - 18, link, 22, "label", C.grey, 480, "end")}`;
  }
  const label = sample ? `<path d="M${W - 190} 24 H${W - 24} V62 H${W - 190} Z" fill="${C.bone}"/>${line(W - 107, 51, sample, 24, "label", C.navy, 150, "middle")}` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${C.navy}"/>${art}${label}</svg>`;
  return Buffer.from(render(svg).render().asPng());
}

/** README badge. Text becomes outlines, because GitHub blocks fonts inside SVG images. */
export function badge(p: Profile) {
  const { standing: st, user } = p;
  const right = `${st.score} pts${st.rank ? `  #${st.rank.position}` : ""}${user.isSample ? "  sample" : ""}`;
  const tier = st.tier.name.toUpperCase();
  const a = 44 + widthOf(tier, 24, "head") + 14;
  const w = Math.ceil(a + widthOf(right, 16, "label") + 30);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="36" viewBox="0 0 ${w} 36"><path d="M0 0 H${w - 10} L${w} 10 V36 H10 L0 26 Z" fill="${C.navy}"/><path d="M${a} 0 H${w - 10} L${w} 10 V36 H${a - 8} Z" fill="${C.red}"/>${place(emblemArt(st.tier.id), 10, 5, 26)}${line(44, 26, tier, 24, "head", C.bone)}${line(a + 10, 24, right, 16, "label", C.navy)}</svg>`;
  const title = `${BRAND}: ${user.name}, ${st.tier.name}, ${st.score} points${user.isSample ? " (sample data)" : ""}`;
  return render(svg).toString().replace(/<svg([^>]*)>/, `<svg$1 role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>`);
}

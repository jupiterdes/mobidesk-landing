// Draws the default share image, the favicon and the sample project screens. Run with `npx tsx scripts/og.ts` after changing the brand.
import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { bannerArt } from "../shared/banners";
import { C, LOGO_ART } from "../shared/brand";

const fonts = ["Unbounded-600", "Onest-600"].map((f) => `server/assets/fonts/${f}.ttf`);
const text = (y: number, size: number, s: string, font = "Unbounded", fill: string = C.star) => `<text x="72" y="${y}" font-family="${font}" font-weight="600" font-size="${size}" fill="${fill}">${s}</text>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="${C.void}"/><svg y="0" width="1200" height="630" viewBox="150 0 1050 400" preserveAspectRatio="xMaxYMid slice">${bannerArt("orbits")}</svg><g transform="translate(72 72) scale(2)">${LOGO_ART}</g>${text(300, 62, "Every rank")}${text(380, 62, "in one orbit")}${text(540, 34, "Rankerrrz", "Unbounded", C.sun)}</svg>`;
writeFileSync("client/public/og.png", new Resvg(svg, { font: { fontFiles: fonts, loadSystemFonts: false } }).render().asPng());
writeFileSync("client/public/favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 48 48" width="48" height="48"><rect x="-4" y="-4" width="48" height="48" rx="12" fill="${C.void}"/>${LOGO_ART}</svg>`);
// Rendered here so the text looks the same whichever fonts a visitor has.
for (const s of ["before", "after", "flow", "mobile"])
  writeFileSync(`client/public/sample/${s}.png`, new Resvg(readFileSync(`client/public/sample/${s}.svg`, "utf8").replace(/font-weight="\d+"/g, "").replace(/font-family="[^"]*"/g, 'font-family="Onest" font-weight="600"'), { font: { fontFiles: fonts, loadSystemFonts: false } }).render().asPng());

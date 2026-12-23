// Draws the default share image, the favicon and the sample project screens. Run with `npx tsx scripts/og.ts` after changing the brand.
import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { C, LOGO_ART } from "../shared/brand";

const fonts = ["Onest-600"].map((f) => `server/assets/fonts/${f}.ttf`);
const text = (y: number, size: number, s: string) => `<text x="64" y="${y}" font-family="Onest" font-weight="600" font-size="${size}" letter-spacing="-2" fill="${C.star}">${s}</text>`;
const photo = `data:image/jpeg;base64,${readFileSync("client/public/space/saturn.jpg").toString("base64")}`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="${C.void}"/><image x="190" y="-30" width="960" height="496" href="${photo}"/><g transform="translate(64 44) scale(1.2)">${LOGO_ART}</g>${text(560, 76, "All your ranks, in one place")}<text x="126" y="79" font-family="Onest" font-weight="600" font-size="32" fill="${C.star}">Rankerrrz</text></svg>`;
writeFileSync("client/public/og.png", new Resvg(svg, { font: { fontFiles: fonts, loadSystemFonts: false } }).render().asPng());
writeFileSync("client/public/favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 48 48" width="48" height="48"><rect x="-4" y="-4" width="48" height="48" rx="12" fill="${C.void}"/>${LOGO_ART}</svg>`);
// Rendered here so the text looks the same whichever fonts a visitor has.
for (const s of ["before", "after", "flow", "mobile"])
  writeFileSync(`client/public/sample/${s}.png`, new Resvg(readFileSync(`client/public/sample/${s}.svg`, "utf8").replace(/font-weight="\d+"/g, "").replace(/font-family="[^"]*"/g, 'font-family="Onest" font-weight="600"'), { font: { fontFiles: fonts, loadSystemFonts: false } }).render().asPng());

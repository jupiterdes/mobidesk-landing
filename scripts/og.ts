// Draws the default share image, the favicon and the sample project screens. Run with `npx tsx scripts/og.ts` after changing the brand.
import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { bannerArt } from "../shared/banners";
import { C, logoSvg } from "../shared/brand";
import { emblemArt } from "../shared/ranks";

const fonts = ["Teko-600", "BarlowCondensed-600"].map((f) => `server/assets/fonts/${f}.ttf`);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="${C.navy}"/><svg y="110" width="1200" height="520" viewBox="0 0 1200 400" preserveAspectRatio="xMaxYMax slice">${bannerArt("slabs")}</svg><g transform="translate(64 60) scale(1.3)">${emblemArt("legend")}</g><text x="58" y="400" font-family="Teko SemiBold" font-size="260" fill="${C.bone}">RANKERRRZ</text><text x="64" y="470" font-family="Barlow Condensed SemiBold" font-size="44" fill="${C.bone}">Rank what you build</text></svg>`;
writeFileSync("client/public/og.png", new Resvg(svg, { font: { fontFiles: fonts, loadSystemFonts: false } }).render().asPng());
writeFileSync("client/public/favicon.svg", logoSvg(40).replace('viewBox="0 0 36 40"', 'viewBox="-6 -4 48 48"').replace(/width="\d+"/, 'width="48"').replace(/height="\d+"/, 'height="48"').replace(/<path/, `<path d="M-6 -4H42V44H-6Z" fill="${C.navy}"/><path`));
// Rendered here so the text looks the same whichever fonts a visitor has.
for (const s of ["before", "after", "flow", "mobile"])
  writeFileSync(`client/public/sample/${s}.png`, new Resvg(readFileSync(`client/public/sample/${s}.svg`, "utf8").replace(/font-family="[^"]*"/g, 'font-family="Barlow Condensed SemiBold"').replace(/font-weight="\d+"/g, ""), { font: { fontFiles: fonts, loadSystemFonts: false } }).render().asPng());

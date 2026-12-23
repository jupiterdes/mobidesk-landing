export interface Credit { asset: string; creator: string; source: string; licence: string; licenceUrl: string; where: string }
/** Single source for the /credits page and CREDITS.md (`npm run credits`). */
export const CREDITS: Credit[] = [
  { asset: "Lucide icons", creator: "Lucide contributors", source: "https://lucide.dev", licence: "ISC (some icons MIT, from Feather)", licenceUrl: "https://lucide.dev/license", where: "Interface icons on every page" },
  { asset: "Unbounded", creator: "The Unbounded Project Authors", source: "https://github.com/googlefonts/unbounded", licence: "SIL Open Font License 1.1", licenceUrl: "https://openfontlicense.org", where: "Headings, player cards and README badge" },
  { asset: "Onest", creator: "The Onest Project Authors", source: "https://github.com/simpals/onest", licence: "SIL Open Font License 1.1", licenceUrl: "https://openfontlicense.org", where: "All other text, player cards and resume PDF" },
  { asset: "Noto Sans Devanagari", creator: "The Noto Project Authors", source: "https://github.com/notofonts/devanagari", licence: "SIL Open Font License 1.1", licenceUrl: "https://openfontlicense.org", where: "Devanagari text in player cards and resume PDF" },
  { asset: "Rank emblems, badges, platform planets, logo, banners and orbit map", creator: "Rankerrrz (original SVG)", source: "https://github.com/jupiterdes/mobidesk-landing/tree/main/shared", licence: "Original work for this project", licenceUrl: "https://github.com/jupiterdes/mobidesk-landing", where: "Every page, player cards, README badge" },
  { asset: "Sample project screens", creator: "Rankerrrz (original SVG)", source: "https://github.com/jupiterdes/mobidesk-landing/tree/main/client/public/sample", licence: "Original work for this project", licenceUrl: "https://github.com/jupiterdes/mobidesk-landing", where: "Projects belonging to sample accounts" },
];
export const creditsMarkdown = () =>
  `# Credits\n\nGenerated from \`shared/credits.ts\` with \`npm run credits\`. The public page at \`/credits\` uses the same list.\nEmblems, badges, planets, logo, banners, orbit map and sample screens are hand-written SVG code. No image generator was used.\n\n| Asset | Creator | Source | Licence | Used in |\n| --- | --- | --- | --- | --- |\n${CREDITS.map((c) => `| ${c.asset} | ${c.creator} | ${c.source} | [${c.licence}](${c.licenceUrl}) | ${c.where} |`).join("\n")}\n`;

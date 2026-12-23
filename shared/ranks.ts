import { C } from "./brand";

export interface Tier {
  id: string;
  name: string;
  min: number;
}
export const TIERS: Tier[] = [
  { id: "recruit", name: "Recruit", min: 0 },
  { id: "maker", name: "Maker", min: 60 },
  { id: "builder", name: "Builder", min: 150 },
  { id: "specialist", name: "Specialist", min: 280 },
  { id: "architect", name: "Architect", min: 450 },
  { id: "principal", name: "Principal", min: 650 },
  { id: "legend", name: "Legend", min: 900 },
];

export const tierFor = (score: number): Tier => TIERS.findLast((t) => score >= t.min) ?? TIERS[0]!;

export function tierProgress(score: number) {
  const tier = tierFor(score);
  const next = TIERS[TIERS.indexOf(tier) + 1] ?? null;
  const percent = next ? Math.round(((score - tier.min) / (next.min - tier.min)) * 100) : 100;
  return { tier, next, percent, toNext: next ? next.min - score : 0 };
}

/** Original emblem artwork on a 96 x 96 grid. Flat palette colours only. */
const ART: Record<string, string> = {
  recruit: `
    <path d="M14 20 L20 14 H34 M62 14 H76 L82 20 M82 76 L76 82 H62 M34 82 H20 L14 76" fill="none" stroke="${C.grey}" stroke-width="3"/>
    <path d="M48 30 L74 56 V70 L48 44 L22 70 V56 Z" fill="${C.grey}"/>`,
  maker: `
    <path d="M48 8 L88 48 L48 88 L8 48 Z" fill="none" stroke="${C.grey}" stroke-width="3"/>
    <path d="M48 24 L70 46 V58 L48 36 L26 58 V46 Z" fill="${C.bone}"/>
    <path d="M48 46 L64 62 L56 70 L48 62 L40 70 L32 62 Z" fill="${C.grey}"/>`,
  builder: `
    <path d="M10 10 H74 L86 22 V86 H22 L10 74 Z" fill="${C.panel}" stroke="${C.grey}" stroke-width="3"/>
    <path d="M24 62 L36 50 H72 V62 L60 74 H24 Z" fill="${C.bone}"/>
    <path d="M24 34 L36 22 H60 V34 L48 46 H24 Z" fill="${C.grey}"/>
    <path d="M66 22 H74 V44 H54 Z" fill="${C.red}"/>`,
  specialist: `
    <path d="M48 4 L90 80 H70 L48 40 L26 80 H6 Z" fill="${C.bone}"/>
    <path d="M48 50 L64 80 L48 92 L32 80 Z" fill="${C.red}"/>
    <path d="M48 4 L48 40 L26 80 H6 Z" fill="${C.grey}"/>`,
  architect: `
    <path d="M48 4 L88 26 V70 L48 92 L8 70 V26 Z" fill="${C.panel}" stroke="${C.bone}" stroke-width="4"/>
    <path d="M24 34 H72 V44 H60 V72 H50 V44 H46 V72 H36 V44 H24 Z" fill="${C.bone}"/>
    <path d="M38 34 L43 18 H53 L58 34 Z" fill="${C.red}"/>`,
  principal: `
    <path d="M2 22 L30 30 V66 L16 58 Z" fill="${C.grey}"/>
    <path d="M94 22 L66 30 V66 L80 58 Z" fill="${C.grey}"/>
    <path d="M28 14 H68 V60 L48 92 L28 60 Z" fill="${C.bone}"/>
    <path d="M48 24 L60 36 V56 L48 74 L36 56 V36 Z" fill="${C.navy}"/>
    <path d="M48 34 L54 44 L48 62 L42 44 Z" fill="${C.red}"/>`,
  legend: `
    <path d="M48 0 L60 20 L84 12 L76 36 L96 48 L76 60 L84 84 L60 76 L48 96 L36 76 L12 84 L20 60 L0 48 L20 36 L12 12 L36 20 Z" fill="${C.red}"/>
    <path d="M48 16 L80 48 L48 80 L16 48 Z" fill="${C.navy}"/>
    <path d="M31 53 L38 46 V62 H31 Z M44 46 L51 39 V62 H44 Z" fill="${C.bone}"/>
    <path d="M57 39 L64 32 V62 H57 Z" fill="${C.red}"/>`,
};
export const emblemArt = (id: string) => ART[id] ?? ART.recruit!;
export const emblemSvg = (id: string, size = 96) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="${size}" height="${size}">${emblemArt(id)}</svg>`;

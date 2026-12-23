import { C } from "./brand";

export interface Tier { id: string; name: string; min: number }
export const TIERS: Tier[] = [
  { id: "stardust", name: "Stardust", min: 0 },
  { id: "meteor", name: "Meteor", min: 100 },
  { id: "moon", name: "Moon", min: 250 },
  { id: "planet", name: "Planet", min: 450 },
  { id: "star", name: "Star", min: 750 },
  { id: "nova", name: "Nova", min: 1100 },
  { id: "galaxy", name: "Galaxy", min: 1600 },
];
export const tierFor = (score: number): Tier => TIERS.findLast((t) => score >= t.min) ?? TIERS[0]!;
export function tierProgress(score: number) {
  const tier = tierFor(score);
  const next = TIERS[TIERS.indexOf(tier) + 1] ?? null;
  const percent = next ? Math.round(((score - tier.min) / (next.min - tier.min)) * 100) : 100;
  return { tier, next, percent, toNext: next ? next.min - score : 0 };
}

const at = (r: number, deg: number, cx = 48, cy = 48) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)].map((n) => Math.round(n * 10) / 10).join(" ");
const dot = (r: number, deg: number, size: number, fill: string) => { const [x, y] = at(r, deg).split(" "); return `<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}"/>`; };
const burst = (n: number, out: number, inner: number, fill: string, turn = 0) => `<path d="M${Array.from({ length: n * 2 }, (_, i) => at(i % 2 ? inner : out, turn + (i * 180) / n)).join(" L")} Z" fill="${fill}" stroke="${fill}" stroke-width="2" stroke-linejoin="round"/>`;
const spark = (x: number, y: number, s: number, fill: string) => `<path d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z" fill="${fill}"/>`;

/** Original emblems on a 96 x 96 grid. Each is a body in space, and the rim gains one lit mark per level. */
const BODY: Record<string, string> = {
  stardust: spark(48, 46, 17, C.dust) + spark(66, 64, 8, C.dust) + spark(30, 63, 6, C.dust) + dot(26, 40, 2.4, C.dust) + dot(27, 310, 1.8, C.dust),
  meteor: `<path d="M20 26 L44 44 M30 18 L52 38 M18 40 L38 54" stroke="${C.dust}" stroke-width="4" stroke-linecap="round"/><circle cx="57" cy="57" r="17" fill="${C.sand}"/><circle cx="51" cy="54" r="4" fill="${C.void}" opacity=".35"/><circle cx="62" cy="64" r="5" fill="${C.void}" opacity=".35"/><circle cx="63" cy="50" r="2.6" fill="${C.void}" opacity=".35"/>`,
  moon: `<path d="M58 20 A29 29 0 1 0 76 58 A24 24 0 0 1 58 20 Z" fill="${C.star}"/><circle cx="36" cy="48" r="4.6" fill="${C.dust}"/><circle cx="46" cy="63" r="3.4" fill="${C.dust}"/><circle cx="33" cy="61" r="2.2" fill="${C.dust}"/>${spark(70, 34, 6, C.dust)}`,
  planet: `<path d="M20 62 A34 11 -20 0 1 76 34" transform="translate(0 -2)" fill="none" stroke="${C.star}" stroke-width="4"/><circle cx="48" cy="48" r="20" fill="${C.ice}"/><path d="M29.5 41 H66.5 M28.3 50 H67.7" stroke="${C.void}" stroke-opacity=".22" stroke-width="5"/><path d="M76 34 C86 40 26 72 20 62" transform="translate(0 -2)" fill="none" stroke="${C.star}" stroke-width="4" stroke-linecap="round"/>`,
  star: `${Array.from({ length: 8 }, (_, i) => `<path d="M${at(26, i * 45)} L${at(i % 2 ? 31 : 35, i * 45)}" stroke="${C.sun}" stroke-width="5.5" stroke-linecap="round"/>`).join("")}<circle cx="48" cy="48" r="18" fill="${C.sun}"/><path d="M38 47 A10 10 0 0 1 47 38" fill="none" stroke="${C.star}" stroke-width="3.4" stroke-linecap="round"/>`,
  nova: `${burst(12, 36, 21, C.coral, 15)}${burst(12, 27, 16, C.sun)}<circle cx="48" cy="48" r="9" fill="${C.star}"/>`,
  galaxy: `<g fill="none" stroke-linecap="round" stroke-width="5.5"><path d="M48 48 C54 40 66 42 67 54 C68 68 48 76 34 68" stroke="${C.sun}"/><path d="M48 48 C42 56 30 54 29 42 C28 28 48 20 62 28" stroke="${C.ice}"/></g><circle cx="48" cy="48" r="8" fill="${C.star}"/>${dot(33, 52, 2.6, C.sun)}${dot(33, 232, 2.6, C.ice)}${dot(28, 108, 1.8, C.star)}${dot(28, 288, 1.8, C.star)}`,
};
const rim = (level: number) => Array.from({ length: 6 }, (_, i) => `<path d="M${at(44, i * 60 - 24)} A44 44 0 0 1 ${at(44, i * 60 + 24)}" fill="none" stroke="${i < level ? C.sun : C.line}" stroke-width="3.4" stroke-linecap="round"/>`).join("");
export const emblemArt = (id: string) => {
  const i = Math.max(0, TIERS.findIndex((t) => t.id === id));
  return `<circle cx="48" cy="48" r="40" fill="#1A2340"/>${BODY[TIERS[i]!.id]}${rim(i)}`;
};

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

/** Every level is a photo of the real thing, in client/public/space. */
export const levelPhoto = (id: string) => `level-${id}.jpg`;

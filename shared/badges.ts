import { C } from "./brand";

export interface BadgeDef { id: string; name: string; what: string; levels: [number, number, number]; art: string }
const S = (d: string, stroke: string = C.star, w = 5) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const O = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

/** Every badge is counted from records the server already holds. Nobody can award themselves one. */
export const BADGES: BadgeDef[] = [
  { id: "docked", name: "Docked", what: "accounts connected", levels: [1, 3, 6], art: O(34, 50, 13, C.ice) + O(66, 50, 13, C.star) + S("M47 50 H53", C.sun, 9) },
  { id: "escape", name: "Escape velocity", what: "points from one account", levels: [60, 120, 200], art: `<path d="M50 20 C63 32 63 50 58 62 H42 C37 50 37 32 50 20 Z" fill="${C.star}"/>` + O(50, 42, 5.5, C.ice) + `<path d="M42 66 H58 L50 82 Z" fill="${C.coral}"/>` + S("M36 54 L29 66 M64 54 L71 66", C.star, 6) },
  { id: "charted", name: "Charted", what: "kinds of platform covered", levels: [2, 3, 4], art: S("M28 62 L42 36 L58 56 L74 32", C.dust, 3) + O(28, 62, 5.5, C.star) + O(42, 36, 7, C.sun) + O(58, 56, 5.5, C.star) + O(74, 32, 6, C.ice) },
  { id: "first-light", name: "First light", what: "projects published", levels: [1, 3, 6], art: S("M24 66 H76", C.star) + `<path d="M34 66 A16 16 0 0 1 66 66 Z" fill="${C.sun}"/>` + S("M50 28 V38 M28 38 L35 46 M72 38 L65 46", C.sun) },
  { id: "signal", name: "Clear signal", what: "projects verified by a mentor", levels: [1, 3, 5], art: O(50, 66, 6.5, C.aurora) + S("M38 54 A17 17 0 0 1 62 54", C.star) + S("M29 43 A30 30 0 0 1 71 43", C.star) + S("M21 32 A43 43 0 0 1 79 32", C.dust) },
  { id: "flight-log", name: "Flight log", what: "achievements verified", levels: [1, 3, 5], art: `<rect x="31" y="24" width="38" height="52" rx="7" fill="${C.star}"/>` + S("M40 38 H60 M40 48 H54", C.dust, 4) + S("M41 62 L48 68 L60 56", C.rust, 5) },
  { id: "podium", name: "Supernova", what: "challenge placements", levels: [1, 3, 5], art: Array.from({ length: 8 }, (_, i) => `<path d="M50 50 L46 34 L50 ${i % 2 ? 24 : 18} L54 34 Z" fill="${i % 2 ? C.coral : C.sun}" transform="rotate(${i * 45} 50 50)"/>`).join("") + O(50, 50, 9, C.star) },
  { id: "weekly", name: "Weekly orbit", what: "challenges entered", levels: [1, 4, 10], art: O(50, 50, 10, C.sun) + S("M74 50 A24 24 0 1 1 64 30", C.star) + O(70, 37, 6, C.ice) },
  { id: "crew", name: "Crew", what: "teammates on shared projects", levels: [1, 3, 6], art: O(35, 44, 10, C.ice) + O(65, 44, 10, C.coral) + O(50, 37, 12, C.star) + S("M26 70 C30 58 70 58 74 70", C.star, 7) },
  { id: "beacon", name: "Beacon", what: "endorsements from teammates", levels: [1, 5, 15], art: `<path d="M43 44 H57 L62 76 H38 Z" fill="${C.star}"/>` + O(50, 35, 8, C.sun) + S("M34 35 L24 31 M34 41 L25 45 M66 35 L76 31 M66 41 L75 45", C.sun, 4) },
  { id: "voyager", name: "Voyager", what: "seasons finished", levels: [1, 3, 6], art: S("M24 70 C34 34 58 28 74 30", C.dust, 3) + O(28, 60, 6, C.coral) + O(44, 40, 7, C.ice) + `<path d="M62 22 L80 30 L64 40 L67 31 Z" fill="${C.star}"/>` },
];
export const badgeById = (id: string) => BADGES.find((b) => b.id === id)!;
export const badgeLevel = (b: BadgeDef, count: number) => b.levels.filter((n) => count >= n).length;
export const LEVEL_NAMES = ["Not earned", "Bronze", "Silver", "Gold"] as const;
const METAL = [C.line, "#C98B5E", "#C9D3E6", C.sun];
/** Patch shape on a 100 x 100 grid, with one stud for each level reached. */
export const badgeArt = (id: string, level: number) =>
  `<path d="M50 4 C62 4 88 16 91 27 C96 42 96 58 91 73 C88 84 62 96 50 96 C38 96 12 84 9 73 C4 58 4 42 9 27 C12 16 38 4 50 4 Z" fill="#1A2340" stroke="${METAL[level]}" stroke-width="4"/><g${level ? "" : ' opacity=".28"'}>${badgeById(id).art}</g>${Array.from({ length: level }, (_, i) => O(50 + (i - (level - 1) / 2) * 9, 88, 2.8, METAL[level]!)).join("")}`;

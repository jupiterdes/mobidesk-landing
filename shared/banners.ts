import { C } from "./brand";

// Fixed star positions, so a banner always draws the same way.
const stars = (seed: number, n = 46) => { let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); return Array.from({ length: n }, () => `<circle cx="${Math.round(r() * 1200)}" cy="${Math.round(r() * 400)}" r="${(0.8 + r() * 1.8).toFixed(1)}" fill="${C.star}" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`).join(""); };
const ring = (cx: number, cy: number, r: number, stroke: string = C.line, w = 2) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}"/>`;
const ball = (cx: number, cy: number, r: number, fill: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;

/** Original flat scenes on a 1200 x 400 grid. */
export const BANNERS: Record<string, { name: string; art: string }> = {
  saturn: { name: "Ringed giant", art: `${stars(11)}<g transform="rotate(-16 930 210)"><path d="M700 210 A230 46 0 0 1 1160 210" fill="none" stroke="${C.dust}" stroke-width="16"/>${ball(930, 210, 128, C.sand)}<path d="M806 180 H1054 M803 226 H1057 M826 276 H1034" stroke="${C.void}" stroke-opacity=".16" stroke-width="16"/><path d="M700 210 A230 46 0 0 0 1160 210" fill="none" stroke="${C.star}" stroke-width="16"/></g>` },
  moons: { name: "Moon phases", art: `${stars(23)}${[0, 1, 2, 3, 4].map((i) => `${ball(560 + i * 145, 200, 52, C.line)}${i === 2 ? ball(850, 200, 52, C.star) : i === 1 || i === 3 ? `<path d="M${560 + i * 145} 148 A52 52 0 0 ${i === 1 ? 1 : 0} ${560 + i * 145} 252 Z" fill="${C.star}"/>` : `<path d="M${560 + i * 145} 148 A52 52 0 0 ${i ? 0 : 1} ${560 + i * 145} 252 A66 66 0 0 ${i ? 1 : 0} ${560 + i * 145} 148 Z" fill="${C.star}"/>`}`).join("")}` },
  constellation: { name: "Constellation", art: `${stars(37, 70)}<path d="M600 290 L720 180 L850 230 L960 110 L1100 170 M850 230 L900 330" fill="none" stroke="${C.dust}" stroke-width="2.5"/>${[[600, 290, 8], [720, 180, 11], [850, 230, 14], [960, 110, 10], [1100, 170, 12], [900, 330, 8]].map(([x, y, r], i) => ball(x!, y!, r!, i === 2 ? C.sun : C.star)).join("")}` },
  eclipse: { name: "Eclipse", art: `${stars(41)}${ball(940, 200, 138, C.sun)}${ball(968, 188, 134, "#0F1530")}${ring(940, 200, 190)}${ring(940, 200, 250)}` },
  comet: { name: "Comet", art: `${stars(59)}<path d="M560 60 L1000 262 M640 40 L1020 236 M620 130 L985 290" stroke="${C.dust}" stroke-width="9" stroke-linecap="round"/>${ball(1030, 278, 48, C.ice)}${ball(1016, 264, 13, C.star)}` },
  orbits: { name: "Orbits", art: `${stars(73)}${[90, 150, 215, 285].map((r) => ring(960, 220, r)).join("")}${ball(960, 220, 44, C.sun)}${ball(1040, 179, 15, C.coral)}${ball(824, 283, 22, C.ice)}${ball(1150, 120, 18, C.aurora)}${ball(702, 98, 26, C.sand)}` },
};
export const bannerArt = (id: string) => (BANNERS[id] ?? BANNERS.saturn!).art;
export const bannerSvg = (id: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400" preserveAspectRatio="xMaxYMid slice"><rect width="1200" height="400" fill="#0F1530"/>${bannerArt(id)}</svg>`;

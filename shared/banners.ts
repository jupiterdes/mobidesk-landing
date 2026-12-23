import { C } from "./brand";

/** Original flat banners on a 1200 x 400 grid. */
export const BANNERS: Record<string, { name: string; art: string }> = {
  slabs: {
    name: "Slabs",
    art: `<path d="M640 400 V260 L760 140 V400 Z" fill="${C.panel}"/><path d="M790 400 V190 L910 70 V400 Z" fill="#2A3947"/><path d="M940 400 V110 L1060 -10 V400 Z" fill="${C.red}"/><path d="M1090 400 V60 L1200 -50 V400 Z" fill="${C.panel}"/>`,
  },
  split: {
    name: "Split",
    art: `<path d="M700 0 H1200 V400 H460 Z" fill="${C.red}"/><path d="M660 0 H680 L440 400 H420 Z" fill="${C.bone}"/><path d="M980 0 H1200 V400 H740 Z" fill="${C.navy}"/>`,
  },
  chevrons: {
    name: "Chevrons",
    art: [0, 1, 2, 3, 4]
      .map((i) => `<path d="M${520 + i * 140} 0 H${580 + i * 140} L${780 + i * 140} 200 L${580 + i * 140} 400 H${520 + i * 140} L${720 + i * 140} 200 Z" fill="${i === 2 ? C.red : i % 2 ? "#2A3947" : C.panel}"/>`)
      .join(""),
  },
  blueprint: {
    name: "Blueprint",
    art:
      `<g stroke="#2A3947" stroke-width="2">${Array.from({ length: 15 }, (_, i) => `<path d="M${i * 80 + 40} 0 V400"/>`).join("")}${Array.from({ length: 5 }, (_, i) => `<path d="M0 ${i * 80 + 40} H1200"/>`).join("")}</g>` +
      `<path d="M680 360 V200 H840 V120 H1000 V40 H1160" fill="none" stroke="${C.bone}" stroke-width="6"/><path d="M986 26 H1014 V54 H986 Z" fill="${C.red}"/>`,
  },
  facets: {
    name: "Facets",
    art: `<path d="M600 400 L820 60 L1000 400 Z" fill="${C.panel}"/><path d="M820 60 L1000 400 L1140 160 Z" fill="#2A3947"/><path d="M820 60 L1140 160 L1200 0 H900 Z" fill="${C.red}"/><path d="M1000 400 L1140 160 L1200 260 V400 Z" fill="${C.bone}"/>`,
  },
  bars: {
    name: "Bars",
    art: [60, 140, 100, 220, 180, 300, 260, 380]
      .map((h, i) => `<path d="M${560 + i * 80} 400 V${400 - h} L${616 + i * 80} ${380 - h} V400 Z" fill="${i === 7 ? C.red : i % 2 ? "#2A3947" : C.panel}"/>`)
      .join(""),
  },
};
export const bannerArt = (id: string) => (BANNERS[id] ?? BANNERS.slabs!).art;
export const bannerSvg = (id: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400" preserveAspectRatio="xMaxYMid slice"><rect width="1200" height="400" fill="${id === "split" ? C.panel : C.navy}"/>${bannerArt(id)}</svg>`;

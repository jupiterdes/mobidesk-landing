export const BRAND = "Rankerrrz";
export const C = {
  red: "#FF4655",
  navy: "#0F1923",
  panel: "#1B2733",
  bone: "#ECE8E1",
  grey: "#8B978F",
  teal: "#17DEA6",
} as const;

/** Three ascending slabs, one for each r. */
export const LOGO_PATHS = [
  { d: "M2 30 L10 22 V38 H2 Z", fill: C.bone },
  { d: "M14 20 L22 12 V38 H14 Z", fill: C.bone },
  { d: "M26 10 L34 2 V38 H26 Z", fill: C.red },
];
export const logoSvg = (size = 40) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 40" width="${(size * 36) / 40}" height="${size}">${LOGO_PATHS.map((p) => `<path d="${p.d}" fill="${p.fill}"/>`).join("")}</svg>`;

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

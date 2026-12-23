export const BRAND = "Rankerrrz";
/** Night sky, starlight and one sun. The rest are planet colours. */
export const C = {
  void: "#0B1020", panel: "#151C31", line: "#2B3554", star: "#F3F0E6", dust: "#9DA7C1",
  sun: "#FFC857", aurora: "#6EE0B4", coral: "#FF8A70", ice: "#8FC7FF", sand: "#D9B38C", sea: "#4FB3AE", rust: "#D9694C",
} as const;

/** One sun and three planets, one for each r. */
export const LOGO_ART = `<circle cx="20" cy="20" r="16.5" fill="none" stroke="${C.dust}" stroke-width="1.6"/><circle cx="20" cy="20" r="7" fill="${C.sun}"/><circle cx="20" cy="3.5" r="3.4" fill="${C.star}"/><circle cx="34.3" cy="28.3" r="3.4" fill="${C.ice}"/><circle cx="5.7" cy="28.3" r="3.4" fill="${C.coral}"/>`;
export const logoSvg = (size = 40) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="${size}" height="${size}">${LOGO_ART}</svg>`;

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

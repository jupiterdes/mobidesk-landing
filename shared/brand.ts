export const BRAND = "Rankerrrz";
/** Black sky, neutral greys and one accent: the cream of Saturn's cloud tops, taken from the hero photo. */
export const C = { void: "#000000", panel: "#111112", line: "#2A2A2C", star: "#F5F4F0", dust: "#A2A1A0", sun: "#EBD5A3", aurora: "#8FD6AC", coral: "#FF9C85" } as const;

/** A ringed planet in one colour, on a 40 x 40 grid. The gap keeps the ring in front of the disc. */
export const LOGO_ART = `<g transform="rotate(-20 20 20)"><circle cx="20" cy="20" r="11.5" fill="${C.star}"/><ellipse cx="20" cy="20" rx="18.4" ry="4.6" fill="none" stroke="${C.void}" stroke-width="5.4"/><path d="M8 16.55 A18.4 4.6 0 1 0 32 16.55" fill="none" stroke="${C.star}" stroke-width="2.4" stroke-linecap="round"/></g>`;
export const logoSvg = (size = 40) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="${size}" height="${size}">${LOGO_ART}</svg>`;

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

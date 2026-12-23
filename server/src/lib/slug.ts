export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/\+/g, "p").replace(/#/g, "sharp").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 80);

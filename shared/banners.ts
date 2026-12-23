/** Photos for the top of a profile, in client/public/space. The ids are stored with each user, so they stay as they are. */
export const BANNERS: Record<string, { name: string; file: string }> = {
  saturn: { name: "Saturn", file: "banner-saturn.jpg" },
  moons: { name: "The Moon", file: "banner-moon.jpg" },
  constellation: { name: "Milky Way", file: "banner-milkyway.jpg" },
  eclipse: { name: "Solar flare", file: "banner-sun.jpg" },
  comet: { name: "Cosmic Cliffs", file: "banner-cliffs.jpg" },
  orbits: { name: "Whirlpool Galaxy", file: "banner-galaxy.jpg" },
};
export const bannerPhoto = (id: string) => (BANNERS[id] ?? BANNERS.saturn!).file;

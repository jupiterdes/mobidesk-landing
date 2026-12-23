export interface BadgeDef { id: string; name: string; what: string; levels: [number, number, number] }
/** Our own badges. Each is counted from records on the server, so nobody can award one to themselves. */
export const BADGES: BadgeDef[] = [
  { id: "docked", name: "Docked", what: "accounts connected", levels: [1, 3, 6] },
  { id: "escape", name: "Escape velocity", what: "points from one account", levels: [60, 120, 200] },
  { id: "charted", name: "Charted", what: "kinds of platform covered", levels: [2, 3, 4] },
  { id: "first-light", name: "First light", what: "projects published", levels: [1, 3, 6] },
  { id: "signal", name: "Clear signal", what: "projects verified by a mentor", levels: [1, 3, 5] },
  { id: "flight-log", name: "Flight log", what: "achievements verified", levels: [1, 3, 5] },
  { id: "podium", name: "Supernova", what: "challenge placements", levels: [1, 3, 5] },
  { id: "weekly", name: "Weekly orbit", what: "challenges entered", levels: [1, 4, 10] },
  { id: "crew", name: "Crew", what: "teammates on shared projects", levels: [1, 3, 6] },
  { id: "beacon", name: "Beacon", what: "endorsements from teammates", levels: [1, 5, 15] },
  { id: "voyager", name: "Voyager", what: "seasons finished", levels: [1, 3, 6] },
];
export const badgeById = (id: string) => BADGES.find((b) => b.id === id)!;
export const badgeLevel = (b: BadgeDef, count: number) => b.levels.filter((n) => count >= n).length;
export const LEVEL_NAMES = ["Not earned", "Bronze", "Silver", "Gold"] as const;
export const METALS = ["#2A2A2C", "#B87B50", "#C9CDD3", "#E8BE5A"] as const;
/** A detail from one of the space photos, in client/public/space. */
export const badgePhoto = (id: string) => `badge-${id}.jpg`;

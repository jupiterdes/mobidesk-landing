import { C } from "./brand";

export const FIELDS = { contest: "Contests", practice: "Practice", code: "Open source", data: "Data science", community: "Community", design: "Design" } as const;
export type Field = keyof typeof FIELDS;
/** A level on the platform itself, and the points it is worth here. */
export type Level = [min: number, name: string, points: number];

export interface Platform {
  id: string; name: string; short: string; color: string; field: Field; tracks: ("DEVELOPER" | "DESIGNER")[];
  /** "auto" reads an official public API. "review" has none we may use, so a mentor opens the profile and confirms the number. */
  mode: "auto" | "review";
  metric: string;
  about?: string;
  /** Where the one-time ownership code goes. */
  place: string;
  handle: { label: string; pattern: RegExp };
  url: (handle: string) => string;
  levels: Level[];
}
const DEV: Platform["tracks"] = ["DEVELOPER"];
const BOTH: Platform["tracks"] = ["DEVELOPER", "DESIGNER"];
const user = (pattern = /^[\w.-]{2,40}$/) => ({ label: "Username", pattern });
const plus = (...l: [number, number][]): Level[] => l.map(([min, points]) => [min, min ? `${min.toLocaleString("en-IN")}+` : "Starting out", points]);

export const PLATFORMS: Platform[] = [
  { id: "codeforces", name: "Codeforces", short: "CF", color: C.ice, field: "contest", tracks: DEV, mode: "auto", metric: "rating", place: "Organization field, under Settings, Social", handle: user(/^[A-Za-z0-9_.-]{3,24}$/), url: (h) => `https://codeforces.com/profile/${h}`,
    levels: [[0, "Newbie", 10], [1200, "Pupil", 60], [1400, "Specialist", 90], [1600, "Expert", 130], [1900, "Candidate Master", 175], [2100, "Master", 210], [2400, "Grandmaster", 250]] },
  { id: "leetcode", name: "LeetCode", short: "LC", color: C.sun, field: "contest", tracks: DEV, mode: "review", metric: "contest rating", place: "Summary on your LeetCode profile", handle: user(), url: (h) => `https://leetcode.com/u/${h}/`,
    levels: plus([0, 10], [1500, 50], [1700, 100], [1900, 150], [2150, 200], [2500, 250]) },
  { id: "codechef", name: "CodeChef", short: "CC", color: C.sand, field: "contest", tracks: DEV, mode: "review", metric: "rating", place: "Name on your CodeChef profile", handle: user(), url: (h) => `https://www.codechef.com/users/${h}`,
    levels: [[0, "1 star", 10], [1400, "2 star", 50], [1600, "3 star", 85], [1800, "4 star", 125], [2000, "5 star", 170], [2200, "6 star", 210], [2500, "7 star", 250]] },
  { id: "atcoder", name: "AtCoder", short: "AC", color: C.star, field: "contest", tracks: DEV, mode: "review", metric: "rating", place: "Affiliation on your AtCoder profile", handle: user(/^\w{3,16}$/), url: (h) => `https://atcoder.jp/users/${h}`,
    levels: [[0, "Gray", 10], [400, "Brown", 50], [800, "Green", 85], [1200, "Cyan", 130], [1600, "Blue", 170], [2000, "Yellow", 210], [2400, "Orange", 250]] },
  { id: "topcoder", name: "Topcoder", short: "TC", color: C.sea, field: "contest", tracks: DEV, mode: "review", metric: "algorithm rating", place: "Short bio on your Topcoder profile", handle: user(), url: (h) => `https://profiles.topcoder.com/${h}`,
    levels: [[0, "Gray", 10], [900, "Green", 60], [1200, "Blue", 110], [1500, "Yellow", 170], [2200, "Red", 250]] },
  { id: "codewars", name: "Codewars", short: "CW", color: C.rust, field: "practice", tracks: DEV, mode: "auto", metric: "honor", place: "Clan field in your Codewars settings", handle: user(/^[\w.-]{1,40}$/), url: (h) => `https://www.codewars.com/users/${h}`,
    levels: plus([0, 10], [250, 40], [1000, 80], [3000, 120], [8000, 160], [20000, 200]) },
  { id: "hackerrank", name: "HackerRank", short: "HR", color: C.aurora, field: "practice", tracks: DEV, mode: "review", metric: "badge stars in total", place: "About section of your HackerRank profile", handle: user(), url: (h) => `https://www.hackerrank.com/profile/${h}`,
    levels: plus([0, 10], [5, 35], [12, 70], [25, 110], [40, 150]) },
  { id: "geeksforgeeks", name: "GeeksforGeeks", short: "GG", color: C.sea, field: "practice", tracks: DEV, mode: "review", metric: "coding score", place: "About section of your GeeksforGeeks profile", handle: user(), url: (h) => `https://www.geeksforgeeks.org/user/${h}/`,
    levels: plus([0, 10], [300, 35], [1000, 75], [2500, 115], [5000, 150]) },
  { id: "github", name: "GitHub", short: "GH", color: C.star, field: "code", tracks: BOTH, mode: "auto", metric: "activity", about: "Stars on your own repositories, plus 5 for each one you updated in the past year.", place: "Bio on your GitHub profile", handle: user(/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/), url: (h) => `https://github.com/${h}`,
    levels: plus([0, 10], [25, 50], [75, 100], [200, 150], [600, 200], [2000, 250]) },
  { id: "kaggle", name: "Kaggle", short: "KG", color: C.ice, field: "data", tracks: DEV, mode: "review", metric: "tier", place: "Bio on your Kaggle profile", handle: user(), url: (h) => `https://www.kaggle.com/${h}`,
    levels: [[0, "Novice", 10], [1, "Contributor", 40], [2, "Expert", 130], [3, "Master", 200], [4, "Grandmaster", 250]] },
  { id: "huggingface", name: "Hugging Face", short: "HF", color: C.sun, field: "data", tracks: DEV, mode: "review", metric: "likes on your work", place: "AI & ML interests on your Hugging Face profile", handle: user(), url: (h) => `https://huggingface.co/${h}`,
    levels: plus([0, 10], [10, 50], [50, 100], [250, 160], [1000, 220]) },
  { id: "stackoverflow", name: "Stack Overflow", short: "SO", color: C.coral, field: "community", tracks: DEV, mode: "auto", metric: "reputation", place: "Location on your Stack Overflow profile", handle: { label: "User number, from your profile link", pattern: /^\d{1,10}$/ }, url: (h) => `https://stackoverflow.com/users/${h}`,
    levels: plus([0, 10], [50, 30], [200, 60], [1000, 110], [3000, 160], [10000, 220]) },
  { id: "dev", name: "DEV Community", short: "DV", color: C.aurora, field: "community", tracks: BOTH, mode: "auto", metric: "reactions on your posts", place: "Bio on your DEV profile", handle: user(/^\w{2,30}$/), url: (h) => `https://dev.to/${h}`,
    levels: plus([0, 10], [25, 35], [100, 70], [500, 120], [2000, 170]) },
  { id: "behance", name: "Behance", short: "BE", color: C.ice, field: "design", tracks: ["DESIGNER"], mode: "review", metric: "appreciations", place: "About section of your Behance profile", handle: user(), url: (h) => `https://www.behance.net/${h}`,
    levels: plus([0, 10], [50, 50], [250, 100], [1000, 160], [5000, 230]) },
  { id: "dribbble", name: "Dribbble", short: "DR", color: C.coral, field: "design", tracks: ["DESIGNER"], mode: "review", metric: "likes on your shots", place: "Bio on your Dribbble profile", handle: user(), url: (h) => `https://dribbble.com/${h}`,
    levels: plus([0, 10], [50, 50], [250, 100], [1000, 160], [5000, 230]) },
];
export const platformById = (id: string) => PLATFORMS.find((p) => p.id === id);
export const PLATFORM_MAX = 250;
/** Kaggle has named tiers instead of a number. */
export const isTiered = (p: Platform) => p.id === "kaggle";
export const showValue = (p: Platform, value: number) => (isTiered(p) ? levelOf(p, value).level[1] : value.toLocaleString("en-IN"));

export function levelOf(p: Platform, value: number) {
  const i = Math.max(0, p.levels.findLastIndex((l) => value >= l[0]));
  return { level: p.levels[i]!, next: p.levels[i + 1] ?? null };
}
/** Points rise in a straight line between two levels, so every bit of progress counts. */
export function platformPoints(p: Platform, value: number) {
  const { level, next } = levelOf(p, value);
  if (!next || isTiered(p)) return level[2];
  return Math.floor(level[2] + ((next[2] - level[2]) * (value - level[0])) / (next[0] - level[0]));
}

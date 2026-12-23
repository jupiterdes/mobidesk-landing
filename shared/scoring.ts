import { PLATFORM_MAX, PLATFORMS } from "./platforms";

export type RuleId =
  | "project_published" | "project_verified" | "achievement_verified" | "portfolio_review"
  | "endorsement" | "challenge_entry" | "challenge_win" | "platform";

export interface Rule {
  id: RuleId;
  name: string;
  /** Points per item. Null when the value depends on the record. */
  points: number | null;
  cap: number;
  verified: boolean;
  how: string;
  improve: string;
  href: string;
  track?: "DEVELOPER" | "DESIGNER";
}

/** The complete scoring policy. The server applies it and the rank page prints it. */
export const RULES: Rule[] = [
  { id: "platform", name: "Connected accounts", points: null, cap: PLATFORMS.length * PLATFORM_MAX, verified: true, how: `Each account you prove is yours earns up to ${PLATFORM_MAX} points, depending on your rank there. They all add up.`, improve: "Connect another account", href: "/accounts" },
  { id: "project_verified", name: "Mentor-verified projects", points: 60, cap: 240, verified: true, how: "60 points for each project a mentor verified this season.", improve: "Request verification on a published project", href: "/dashboard" },
  { id: "achievement_verified", name: "Verified achievements", points: 40, cap: 160, verified: true, how: "40 points for each achievement a mentor confirmed this season.", improve: "Add an achievement with evidence and send it for review", href: "/dashboard#achievements" },
  { id: "portfolio_review", name: "Portfolio review", points: null, cap: 150, verified: true, how: "A mentor scores your portfolio out of 100. Your best score this season is multiplied by 1.5.", improve: "Submit your portfolio link for mentor review", href: "/dashboard#reviews", track: "DESIGNER" },
  { id: "challenge_win", name: "Challenge placements", points: null, cap: 360, verified: true, how: "120, 80 or 50 points for first, second or third place, picked by a mentor.", improve: "Aim for a top-three place in a weekly challenge", href: "/challenges" },
  { id: "challenge_entry", name: "Challenge entries", points: 15, cap: 120, verified: false, how: "15 points for each weekly challenge you enter.", improve: "Enter this week's challenge", href: "/challenges" },
  { id: "endorsement", name: "Teammate endorsements", points: 5, cap: 60, verified: true, how: "5 points for each skill endorsed by someone who shares a project with you.", improve: "Add teammates to a shared project so they can endorse you", href: "/dashboard" },
  { id: "project_published", name: "Published projects", points: 10, cap: 50, verified: false, how: "10 points for each project you published or joined this season.", improve: "Publish another project", href: "/projects/new" },
];
export const ruleById = Object.fromEntries(RULES.map((r) => [r.id, r])) as Record<RuleId, Rule>;
export const WIN_POINTS: Record<number, number> = { 1: 120, 2: 80, 3: 50 };

export interface Fact { rule: RuleId; label: string; points: number; occurredAt: Date }

/** Applies each rule's cap. Earlier facts count first and the capped remainder is kept visible as 0. */
export function applyCaps(facts: Fact[]): Fact[] {
  const used: Partial<Record<RuleId, number>> = {};
  return [...facts]
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())
    .map((f) => {
      const left = ruleById[f.rule].cap - (used[f.rule] ?? 0);
      const points = Math.max(0, Math.min(f.points, left));
      used[f.rule] = (used[f.rule] ?? 0) + points;
      return { ...f, points };
    });
}

/** Semesters: January to June is Spring, July to December is Autumn (UTC). */
export function seasonFor(date: Date) {
  const y = date.getUTCFullYear();
  const spring = date.getUTCMonth() < 6;
  return {
    slug: `${y}-${spring ? "spring" : "autumn"}`,
    name: `${spring ? "Spring" : "Autumn"} ${y}`,
    startsAt: new Date(Date.UTC(y, spring ? 0 : 6, 1)),
    endsAt: spring ? new Date(Date.UTC(y, 6, 1)) : new Date(Date.UTC(y + 1, 0, 1)),
  };
}

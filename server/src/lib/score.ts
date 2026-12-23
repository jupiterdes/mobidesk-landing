import type { Season } from "../generated/client";
import { applyCaps, RULES, WIN_POINTS, type Fact, ruleById } from "../../../shared/scoring";
import { isTiered, platformById, platformPoints, showValue } from "../../../shared/platforms";
import { db } from "./db";
import { currentSeason } from "./season";

/** Numbers from an API stay fresh on their own. A number a mentor confirmed has to be confirmed again each season. */
export const accountCounts = (a: { checkedBy: string | null; refreshedAt: Date }, season: Season) => !a.checkedBy || a.refreshedAt >= season.startsAt;

/** Rebuilds a user's points for one season from source records. Idempotent. */
export async function recomputeScore(userId: string, season?: Season) {
  season ??= await currentSeason();
  if (season.closedAt) return;
  const { startsAt, endsAt } = season;
  const within = { gte: startsAt, lt: endsAt };
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      memberships: { where: { status: "ACCEPTED", project: { status: "PUBLISHED", hiddenAt: null } }, include: { project: true } },
      achievements: { where: { verifiedAt: within } },
      reviews: { where: { kind: "PORTFOLIO", status: "APPROVED", decidedAt: within } },
      endorsementsIn: { where: { createdAt: within }, include: { from: true, skill: true } },
      entries: { where: { createdAt: within }, include: { challenge: true } },
      accounts: true,
    },
  });
  if (!user) return;

  const facts: Fact[] = [];
  const add = (rule: Fact["rule"], label: string, occurredAt: Date, points = ruleById[rule].points ?? 0) => {
    const only = ruleById[rule].track;
    if (points > 0 && (!only || only === user.track)) facts.push({ rule, label, points, occurredAt });
  };
  const inSeason = (d: Date | null): d is Date => !!d && d >= startsAt && d < endsAt;

  if (user.role === "STUDENT") {
    for (const { project } of user.memberships) {
      if (inSeason(project.publishedAt)) add("project_published", project.title, project.publishedAt);
      if (inSeason(project.verifiedAt)) add("project_verified", project.title, project.verifiedAt);
    }
    for (const a of user.achievements) add("achievement_verified", a.title, a.verifiedAt!);
    const best = user.reviews.reduce((m, r) => ((r.score ?? 0) > (m?.score ?? -1) ? r : m), user.reviews[0]);
    if (best) add("portfolio_review", `Portfolio scored ${best.score ?? 0}/100`, best.decidedAt!, Math.round((best.score ?? 0) * 1.5));
    for (const e of user.endorsementsIn) add("endorsement", `${e.skill.name}, by ${e.from.name}`, e.createdAt);
    for (const e of user.entries) {
      add("challenge_entry", e.challenge.title, e.createdAt);
      if (e.placement) add("challenge_win", `Place ${e.placement} in ${e.challenge.title}`, e.pickedAt ?? e.createdAt, WIN_POINTS[e.placement]);
    }
    for (const a of user.accounts) {
      const p = platformById(a.provider);
      if (p && p.tracks.includes(user.track) && accountCounts(a, season)) add("platform", `${p.name}, ${showValue(p, a.value)}${isTiered(p) ? "" : ` ${p.metric}`}`, a.connectedAt > startsAt ? a.connectedAt : startsAt, platformPoints(p, a.value));
    }
  }

  const lines = applyCaps(facts);
  const score = lines.reduce((n, l) => n + l.points, 0);
  const key = { userId, seasonId: season.id };
  await db.$transaction([
    // The upsert locks the row first, so two recomputes for one user run in turn.
    db.seasonScore.upsert({ where: { userId_seasonId: key }, create: { ...key, track: user.track, score }, update: { track: user.track, score } }),
    db.scoreLine.deleteMany({ where: key }),
    db.scoreLine.createMany({ data: lines.map((l) => ({ ...key, rule: l.rule, label: l.label, points: l.points, verified: ruleById[l.rule].verified, occurredAt: l.occurredAt })) }),
  ]);
  return score;
}
export const recomputeAll = async (ids: string[]) => {
  for (const id of new Set(ids)) await recomputeScore(id);
};
export const projectMemberIds = async (projectId: string) =>
  (await db.projectMember.findMany({ where: { projectId, status: "ACCEPTED" }, select: { userId: true } })).map((m) => m.userId);

/** Points grouped by rule, with what is still available. */
export async function explainScore(userId: string) {
  const season = await currentSeason();
  const [user, lines] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId } }),
    db.scoreLine.findMany({ where: { userId, seasonId: season.id }, orderBy: { occurredAt: "desc" } }),
  ]);
  const rules = RULES.filter((r) => !r.track || r.track === user.track).map((r) => {
    const mine = lines.filter((l) => l.rule === r.id);
    const earned = mine.reduce((n, l) => n + l.points, 0);
    return { ...r, earned, remaining: r.cap - earned, lines: mine.map((l) => ({ label: l.label, points: l.points, at: l.occurredAt })) };
  });
  return { season, score: lines.reduce((n, l) => n + l.points, 0), rules };
}

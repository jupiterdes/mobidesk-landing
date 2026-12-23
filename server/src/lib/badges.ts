import { BADGES, badgeLevel } from "../../../shared/badges";
import { platformById, platformPoints } from "../../../shared/platforms";
import { db } from "./db";

/** Counts every badge from stored records. Badges about accounts are left out when the owner hides those. */
export async function badgesFor(userId: string, showAccounts: boolean) {
  const own = { status: "PUBLISHED" as const, hiddenAt: null, members: { some: { userId, status: "ACCEPTED" as const } } };
  const [accounts, published, verified, awards, placed, entered, mates, endorsements, seasons] = await Promise.all([
    db.connectedAccount.findMany({ where: { userId } }),
    db.project.count({ where: own }),
    db.project.count({ where: { ...own, verifiedAt: { not: null } } }),
    db.achievement.count({ where: { userId, verifiedAt: { not: null } } }),
    db.challengeEntry.count({ where: { userId, placement: { not: null } } }),
    db.challengeEntry.count({ where: { userId } }),
    db.projectMember.findMany({ where: { userId: { not: userId }, status: "ACCEPTED", project: own }, distinct: ["userId"], select: { userId: true } }),
    db.endorsement.count({ where: { toId: userId } }),
    db.seasonScore.count({ where: { userId, score: { gt: 0 }, season: { closedAt: { not: null } } } }),
  ]);
  const known = accounts.flatMap((a) => { const p = platformById(a.provider); return p ? [{ p, points: platformPoints(p, a.value) }] : []; });
  const count: Record<string, number> = {
    docked: known.length, escape: Math.max(0, ...known.map((k) => k.points)), charted: new Set(known.map((k) => k.p.field)).size,
    "first-light": published, signal: verified, "flight-log": awards, podium: placed, weekly: entered, crew: mates.length, beacon: endorsements, voyager: seasons,
  };
  return BADGES.filter((b) => showAccounts || !["docked", "escape", "charted"].includes(b.id))
    .map((b) => ({ id: b.id, count: count[b.id]!, level: badgeLevel(b, count[b.id]!) }));
}

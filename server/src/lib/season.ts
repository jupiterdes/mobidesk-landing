import { Prisma, type Season, type Track } from "../generated/client";
import { seasonFor } from "../../../shared/scoring";
import { db } from "./db";

export async function currentSeason(now = new Date()): Promise<Season> {
  const s = seasonFor(now);
  return (await db.season.findUnique({ where: { slug: s.slug } })) ?? db.season.upsert({ where: { slug: s.slug }, create: s, update: {} });
}
export const previousSeason = (season: Season) =>
  db.season.findFirst({ where: { endsAt: { lte: season.startsAt } }, orderBy: { startsAt: "desc" } });

export type BoardSort = "score" | "improved";
export interface BoardQuery {
  track: Track;
  sample: boolean;
  season: Season;
  college?: string;
  batch?: number;
  skill?: string;
  sort?: BoardSort;
  /** Ranks members by their number on one platform instead of by points. */
  platform?: string;
  /** Narrows the list without changing anyone's rank. */
  find?: string;
}
export interface BoardRow { userId: string; score: number; previous: number | null; rank: number; total: number; found: number }

/** Every ranking in the app goes through this query, so privacy rules live in one place. */
async function boardSql(q: BoardQuery, tail: Prisma.Sql): Promise<BoardRow[]> {
  const boards = [q.college && "COLLEGE", q.batch && "BATCH", q.skill && "SKILL", q.sort === "improved" && "IMPROVED", q.platform && "PLATFORM"].filter(Boolean) as string[];
  if (!boards.length) boards.push("OVERALL");
  const prev = await previousSeason(q.season);
  const improved = q.sort === "improved";
  return db.$queryRaw<BoardRow[]>`
    WITH base AS (
      SELECT s."userId", s.score, p.score AS previous, u.name,
             ${q.platform ? Prisma.sql`a.value` : improved ? Prisma.sql`s.score - p.score` : Prisma.sql`s.score`} AS sort_key
      FROM "SeasonScore" s
      JOIN "User" u ON u.id = s."userId"
      LEFT JOIN "SeasonScore" p ON p."userId" = s."userId" AND p."seasonId" = ${prev?.id ?? ""}
      ${q.platform ? Prisma.sql`JOIN "ConnectedAccount" a ON a."userId" = u.id AND a.provider = ${q.platform} AND u."showAccounts" AND (a."checkedBy" IS NULL OR a."refreshedAt" >= ${q.season.startsAt})` : Prisma.empty}
      WHERE s."seasonId" = ${q.season.id} AND s.track = ${q.track}::"Track" AND s.score > 0
        AND u.role = 'STUDENT' AND u.visibility = 'PUBLIC' AND u."suspendedAt" IS NULL AND u."onboardedAt" IS NOT NULL
        AND u."isSample" = ${q.sample}
        AND NOT (u."leftBoards" && ${boards}::"Board"[])
        ${q.college ? Prisma.sql`AND u."showCollege" AND u."collegeId" IN (SELECT id FROM "College" WHERE slug = ${q.college})` : Prisma.empty}
        ${q.batch ? Prisma.sql`AND u.batch = ${q.batch}` : Prisma.empty}
        ${q.skill ? Prisma.sql`AND EXISTS (SELECT 1 FROM "UserSkill" us JOIN "Skill" k ON k.id = us."skillId" WHERE us."userId" = u.id AND k.slug = ${q.skill})` : Prisma.empty}
        ${improved ? Prisma.sql`AND p.score IS NOT NULL AND s.score > p.score` : Prisma.empty}
    ), ranked AS (
      SELECT *, (RANK() OVER (ORDER BY sort_key DESC))::int AS rank, (COUNT(*) OVER ())::int AS total FROM base
    )
    SELECT "userId", score, previous, rank, total, (COUNT(*) OVER ())::int AS found FROM ranked ${tail}`;
}
export const boardPage = (q: BoardQuery, page: number, size: number) =>
  boardSql(q, Prisma.sql`${q.find ? Prisma.sql`WHERE name ILIKE ${`%${q.find.replace(/[\\%_]/g, "\\$&")}%`}` : Prisma.empty} ORDER BY rank, name, "userId" LIMIT ${size} OFFSET ${(page - 1) * size}`);
export const boardEntry = async (q: BoardQuery, userId: string) => (await boardSql(q, Prisma.sql`WHERE "userId" = ${userId}`))[0] ?? null;

/** Freezes positions for every season that has ended. Safe to run repeatedly. */
export async function closeSeasons(now = new Date()) {
  const { recomputeScore } = await import("./score");
  const due = await db.season.findMany({ where: { closedAt: null, endsAt: { lte: now } } });
  for (const season of due) {
    const users = await db.user.findMany({ where: { role: "STUDENT", onboardedAt: { not: null }, createdAt: { lt: season.endsAt } }, select: { id: true } });
    for (const u of users) await recomputeScore(u.id, season);
    for (const track of ["DEVELOPER", "DESIGNER"] as const)
      for (const sample of [false, true])
        for (const row of await boardPage({ track, sample, season }, 1, 1_000_000))
          await db.seasonScore.update({ where: { userId_seasonId: { userId: row.userId, seasonId: season.id } }, data: { finalRank: row.rank, finalTotal: row.total } });
    await db.season.update({ where: { id: season.id }, data: { closedAt: now } });
  }
  return due.length;
}

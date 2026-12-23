import type { Prisma, User } from "../generated/client";
import type { Section } from "../../../shared/schemas";
import { tierFor } from "../../../shared/ranks";
import { db } from "./db";
import { boardEntry, currentSeason } from "./season";

export const cardInclude = { avatar: true, college: true } satisfies Prisma.UserInclude;
type CardUser = Prisma.UserGetPayload<{ include: typeof cardInclude }>;
export const cardOf = (u: CardUser) => ({
  username: u.username!, name: u.name, headline: u.headline, track: u.track, batch: u.batch,
  college: u.showCollege ? (u.college?.name ?? null) : null,
  avatar: u.avatar?.url ?? null, isSample: u.isSample,
});

export const projectInclude = {
  cover: true, before: true, after: true,
  images: { orderBy: { order: "asc" }, include: { upload: true } },
  owner: { include: cardInclude },
  verifiedBy: { select: { name: true } },
  members: { orderBy: { createdAt: "asc" }, include: { user: { include: cardInclude } } },
} satisfies Prisma.ProjectInclude;
type FullProject = Prisma.ProjectGetPayload<{ include: typeof projectInclude }>;

/** Teammates with private or suspended accounts keep their credit out of public view. */
const showable = (u: User) => u.visibility === "PUBLIC" && !u.suspendedAt;
export const projectView = (p: FullProject, viewerId?: string) => ({
  id: p.id, kind: p.kind, title: p.title, summary: p.summary, description: p.description, role: p.role, stack: p.stack,
  liveUrl: p.liveUrl, repoUrl: p.repoUrl, prototypeUrl: p.prototypeUrl, problem: p.problem, process: p.process, outcome: p.outcome,
  cover: p.cover?.url ?? p.images[0]?.upload.url ?? null, coverId: p.coverId, beforeId: p.beforeId, afterId: p.afterId,
  before: p.before?.url ?? null, after: p.after?.url ?? null,
  images: p.images.map((i) => ({ uploadId: i.uploadId, url: i.upload.url, alt: i.alt, width: i.upload.width, height: i.upload.height })),
  status: p.status, pin: p.pin, publishedAt: p.publishedAt, hidden: !!p.hiddenAt,
  verified: p.verifiedAt ? { at: p.verifiedAt, by: p.verifiedBy?.name ?? "A former mentor" } : null,
  owner: cardOf(p.owner), isOwner: viewerId === p.ownerId,
  members: p.members
    .filter((m) => (m.status === "ACCEPTED" && showable(m.user)) || viewerId === p.ownerId || viewerId === m.userId)
    .map((m) => ({ ...cardOf(m.user), role: m.role, status: m.status, isOwner: m.userId === p.ownerId })),
});
export type ProjectView = ReturnType<typeof projectView>;

export const isVisible = (u: User, viewerId?: string) =>
  u.id === viewerId || (u.visibility === "PUBLIC" && !!u.onboardedAt && !u.suspendedAt);
export const sectionsOf = (u: User) => u.sections as unknown as Section[];
export const showsSection = (u: User, id: Section["id"]) => sectionsOf(u).find((s) => s.id === id)?.visible ?? false;

export async function standing(u: User) {
  const season = await currentSeason();
  const [row, entry] = await Promise.all([
    db.seasonScore.findUnique({ where: { userId_seasonId: { userId: u.id, seasonId: season.id } } }),
    boardEntry({ track: u.track, sample: u.isSample, season }, u.id),
  ]);
  const score = row?.score ?? 0;
  return { score, tier: tierFor(score), season: season.name, rank: entry ? { position: entry.rank, total: entry.total } : null };
}

/** The shared source for the public profile, PNG cards and resume. */
export async function buildProfile(username: string, viewer?: User) {
  const u = await db.user.findUnique({
    where: { username: username.toLowerCase() },
    include: {
      ...cardInclude,
      skills: { orderBy: { order: "asc" }, include: { skill: true } },
      endorsementsIn: { include: { from: { select: { name: true, username: true, visibility: true } }, project: { select: { id: true, title: true } } } },
      achievements: { orderBy: { date: "desc" }, include: { verifiedBy: { select: { name: true } } } },
      accounts: true,
      seasonScores: { where: { season: { closedAt: { not: null } } }, include: { season: true }, orderBy: { season: { startsAt: "desc" } } },
    },
  });
  if (!u || !isVisible(u, viewer?.id)) return null;
  const isOwner = viewer?.id === u.id;
  const can = (id: Section["id"]) => isOwner || showsSection(u, id);
  const projects = can("projects") || can("highlights")
    ? (await db.project.findMany({
        where: { status: "PUBLISHED", hiddenAt: null, members: { some: { userId: u.id, status: "ACCEPTED" } }, owner: { visibility: "PUBLIC", suspendedAt: null } },
        include: projectInclude, orderBy: { publishedAt: "desc" },
      })).map((p) => projectView(p, viewer?.id))
    : [];
  const shared = viewer && !isOwner
    ? await db.project.findMany({
        where: { status: "PUBLISHED", hiddenAt: null, AND: [{ members: { some: { userId: u.id, status: "ACCEPTED" } } }, { members: { some: { userId: viewer.id, status: "ACCEPTED" } } }] },
        select: { id: true, title: true },
      })
    : [];
  return {
    user: { ...cardOf(u), bio: u.bio, course: u.course, banner: u.banner, visibility: u.visibility, openToRecruiters: u.openToRecruiters, role: u.role, joined: u.createdAt },
    standing: await standing(u),
    sections: sectionsOf(u).filter((s) => isOwner || s.visible),
    highlights: can("highlights") ? projects.filter((p) => p.pin !== null && p.owner.username === u.username).sort((a, b) => a.pin! - b.pin!) : [],
    skills: can("skills")
      ? u.skills.map((s) => ({
          id: s.skillId, name: s.skill.name, level: s.level,
          endorsements: u.endorsementsIn.filter((e) => e.skillId === s.skillId).map((e) => ({
            by: e.from.visibility === "PUBLIC" ? e.from.name : "A teammate",
            username: e.from.visibility === "PUBLIC" ? e.from.username : null, project: e.project.title, mine: e.fromId === viewer?.id,
          })),
        }))
      : [],
    achievements: can("achievements")
      ? u.achievements.map((a) => ({ id: a.id, title: a.title, issuer: a.issuer, date: a.date, description: a.description, evidenceUrl: a.evidenceUrl, verified: a.verifiedAt ? { at: a.verifiedAt, by: a.verifiedBy?.name ?? "A former mentor" } : null }))
      : [],
    projects: can("projects") ? projects : [],
    seasons: can("seasons") ? u.seasonScores.map((s) => ({ name: s.season.name, score: s.score, tier: tierFor(s.score), rank: s.finalRank, total: s.finalTotal, track: s.track })) : [],
    accounts: can("accounts") && (isOwner || u.showAccounts) ? u.accounts.map(accountView) : [],
    viewer: { isOwner, canEndorse: shared.length > 0, sharedProject: shared[0]?.title ?? null },
  };
}
export type Profile = NonNullable<Awaited<ReturnType<typeof buildProfile>>>;

export const accountView = (a: Prisma.ConnectedAccountGetPayload<object>) => {
  const d = a.data as { sample?: boolean; rating?: number; maxRating?: number; rank?: string; repos?: unknown[] };
  return {
    provider: a.provider, handle: a.handle, connectedAt: a.connectedAt, refreshedAt: a.refreshedAt, rating: d.rating ?? null, maxRating: d.maxRating ?? null, rank: d.rank ?? null, repos: d.repos?.length ?? null,
    // Sample handles are invented, so linking them could point at a stranger.
    url: d.sample ? null : a.provider === "GITHUB" ? `https://github.com/${a.handle}` : `https://codeforces.com/profile/${a.handle}`,
  };
};

import { BRIEFS } from "../../../shared/briefs";
import { db } from "./db";
import { ensureDemo } from "./demo";
import { refreshAccounts } from "./platforms";
import { recomputeScore } from "./score";
import { closeSeasons, currentSeason } from "./season";

const WEEK = 7 * 86_400_000;
/** Adds this week's coding and design brief, Monday to Sunday (UTC). */
export async function ensureChallenges(now = new Date()) {
  const day = (now.getUTCDay() + 6) % 7;
  const startsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day));
  const n = Math.floor(startsAt.getTime() / WEEK);
  for (const kind of ["CODING", "DESIGN"] as const) {
    const brief = BRIEFS[kind][n % BRIEFS[kind].length]!;
    const slug = `${kind.toLowerCase()}-${startsAt.toISOString().slice(0, 10)}`;
    await db.challenge.upsert({ where: { slug }, create: { ...brief, slug, startsAt, endsAt: new Date(startsAt.getTime() + WEEK - 1) }, update: {} });
  }
}

export async function runJobs(now = new Date()) {
  await currentSeason(now);
  await closeSeasons(now);
  await ensureChallenges(now);
  await ensureDemo();
  await db.session.deleteMany({ where: { expiresAt: { lt: now } } });
  await db.token.deleteMany({ where: { expiresAt: { lt: now } } });
  await db.contactRequest.deleteMany({ where: { status: "UNCONFIRMED", expiresAt: { lt: now } } });
  const key = "score-refresh";
  const today = now.toISOString().slice(0, 10);
  if ((await db.appState.findUnique({ where: { key } }))?.value !== today) {
    for (const u of await db.user.findMany({ where: { role: "STUDENT", isSample: false, onboardedAt: { not: null } }, select: { id: true } })) await recomputeScore(u.id);
    await db.appState.upsert({ where: { key }, create: { key, value: today }, update: { value: today } });
  }
}
let busy = false;
export function startJobs() {
  const run = async () => {
    if (busy) return;
    busy = true;
    await runJobs().then(() => refreshAccounts()).catch((e) => console.error("Scheduled jobs failed:", e));
    busy = false;
  };
  void run();
  return setInterval(run, 10 * 60_000);
}

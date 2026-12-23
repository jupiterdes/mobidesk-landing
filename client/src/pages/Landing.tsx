import { Link } from "react-router";
import { BADGES } from "../../../shared/badges";
import { FIELDS, PLATFORM_MAX, PLATFORMS } from "../../../shared/platforms";
import { TIERS } from "../../../shared/ranks";
import { Badge, Emblem, OrbitMap, Planet } from "../components/art";
import { BoardTable } from "../components/board";
import { ButtonLink, Load } from "../components/ui";
import { useApi, useConfig, useMe, useTitle } from "../lib/hooks";
import type { Board } from "../lib/types";

// Contests sit closest, the way they weigh most for a student profile.
const HERO = ["codeforces", "leetcode", "github", "kaggle", "codechef", "stackoverflow", "behance", "atcoder", "codewars", "hackerrank", "dribbble", "huggingface", "geeksforgeeks", "dev", "topcoder"].map((id) => ({ id }));

function Preview() {
  const real = useApi<Board>("/leaderboard/developers");
  const config = useConfig();
  const useReal = !real.data || real.data.total >= 5 || !config?.features.demo;
  const sample = useApi<Board>(useReal ? null : "/leaderboard/developers?sample=1");
  const me = useMe();
  return (
    <Load q={useReal ? real : sample} rows={5}>
      {(b) => b.rows.length ? <BoardTable rows={b.rows.slice(0, 5)} me={me?.username} /> : <p className="rounded-lg bg-panel p-6">Nobody has scored this season yet. The first connected account takes first place.</p>}
    </Load>
  );
}

export default function Landing() {
  useTitle("Rankerrrz");
  const me = useMe();
  const season = useConfig()?.season;
  return (
    <>
      <div className="sky"><section className="wrap grid items-center gap-6 pt-10 lg:min-h-[calc(100dvh-5rem)] lg:grid-cols-[1.05fr_1fr] lg:py-6">
        <div>
          <h1 className="text-[clamp(2.1rem,5.2vw,4rem)] leading-[1.1]">Every rank you have, in one orbit</h1>
          <p className="mt-6 max-w-[44ch] text-lg text-dust">Connect Codeforces, LeetCode, GitHub, Kaggle and more. Rankerrrz turns them into one score, one profile and one leaderboard for college developers and designers.</p>
          <ButtonLink to={me ? "/accounts" : "/signup"} primary className="mt-8">{me ? "Connect your accounts" : "Create your profile"}</ButtonLink>
        </div>
        <OrbitMap items={HERO} centre="You" className="mx-auto w-full max-w-[600px]" />
      </section></div>

      <section className="wrap pt-20 lg:pt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><h2 className="text-2xl md:text-3xl">{season?.name ?? "This season"} leaderboard</h2><Link to="/leaderboard/developers" className="link label">See everyone</Link></div>
        <Preview />
      </section>

      <section className="wrap grid gap-x-16 gap-y-8 pt-28 lg:grid-cols-[1fr_1.7fr]">
        <div><h2 className="text-2xl md:text-3xl">Fifteen platforms, one score</h2><p className="mt-4 max-w-[42ch] text-dust">Each account is worth up to {PLATFORM_MAX} points, and they add up. You prove an account is yours with a one-time code, so nobody can borrow someone else's rank.</p></div>
        <dl className="divide-y divide-line">
          {Object.entries(FIELDS).map(([id, name]) => (
            <div key={id} className="grid gap-3 py-4 first:pt-0 sm:grid-cols-[8rem_1fr]"><dt className="pt-1 text-dust">{name}</dt><dd className="flex flex-wrap gap-x-6 gap-y-3">{PLATFORMS.filter((p) => p.field === id).map((p) => <span key={p.id} className="label flex items-center gap-2.5"><Planet id={p.id} size={32} />{p.name}</span>)}</dd></div>
          ))}
        </dl>
      </section>

      <section className="wrap pt-28">
        <h2 className="text-2xl md:text-3xl">From stardust to galaxy</h2>
        <p className="mt-4 max-w-[56ch] text-dust">Your points set your level. Each semester starts again at zero, and the level you finish with stays on your profile.</p>
        <ol className="mt-10 grid grid-cols-2 gap-y-9 sm:grid-cols-4 lg:grid-cols-7">
          {TIERS.map((t) => <li key={t.id}><Emblem tier={t} size={84} /><p className="label mt-3">{t.name}</p><p className="text-sm text-dust">{t.min ? `${t.min} points` : "Everyone starts here"}</p></li>)}
        </ol>
      </section>

      <section className="wrap grid items-center gap-x-16 gap-y-8 pt-28 lg:grid-cols-[1fr_1.7fr]">
        <div><h2 className="text-2xl md:text-3xl">Badges you have to earn</h2><p className="mt-4 max-w-[42ch] text-dust">{BADGES.length} badges in bronze, silver and gold. They count real accounts, verified projects, teammates and challenge results.</p></div>
        <ul className="flex flex-wrap gap-4">{BADGES.map((b, i) => <li key={b.id}><Badge id={b.id} level={3 - (i % 3)} size={88} /></li>)}</ul>
      </section>
    </>
  );
}

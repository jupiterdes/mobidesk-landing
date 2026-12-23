import { Link } from "react-router";
import { PLATFORM_MAX, PLATFORMS } from "../../../shared/platforms";
import { TIERS } from "../../../shared/ranks";
import { Emblem, PlatformLogo } from "../components/art";
import { BoardTable } from "../components/board";
import { ButtonLink, Load } from "../components/ui";
import { useApi, useConfig, useMe, useTitle } from "../lib/hooks";
import type { Board } from "../lib/types";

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
      <section className="lg:min-h-[calc(100dvh-4rem)] lg:pb-12">
        <div className="overflow-hidden"><img src="/space/saturn.jpg" width={2048} height={1059} alt="Saturn and its rings, photographed by the Cassini spacecraft" className="mx-auto block aspect-[1.55] w-full object-cover sm:aspect-auto sm:object-contain lg:h-[calc(100dvh-20rem)] lg:min-h-80" /></div>
        <div className="wrap mt-4 grid gap-x-16 gap-y-6 md:grid-cols-[1.35fr_1fr] md:items-end">
          <h1 className="text-[clamp(2.6rem,6vw,4.75rem)] leading-[1.02]">All your ranks, in one place</h1>
          <div><p className="max-w-[40ch] text-lg text-dust">Connect GitHub, LeetCode, Codeforces and Kaggle. Get one score, one profile and a place on the college leaderboard.</p><ButtonLink to={me ? "/accounts" : "/signup"} primary className="mt-6">{me ? "Connect your accounts" : "Create your profile"}</ButtonLink></div>
        </div>
      </section>

      <section className="wrap pt-24 md:pt-32">
        <h2 className="text-3xl md:text-4xl">Connect what you already use</h2>
        <p className="mt-4 max-w-[52ch] text-dust">Each account adds up to {PLATFORM_MAX} points. A one-time code on your profile proves it is yours.</p>
        <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-5">{PLATFORMS.map((p) => <li key={p.id} className="flex items-center gap-3"><PlatformLogo id={p.id} size={28} /><span>{p.name}</span></li>)}</ul>
      </section>

      <section className="wrap pt-28 md:pt-40">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><h2 className="text-3xl md:text-4xl">{season?.name ?? "This season"}</h2><Link to="/leaderboard/developers" className="link">Full leaderboard</Link></div>
        <Preview />
      </section>

      <section className="wrap pt-28 md:pt-40">
        <h2 className="text-3xl md:text-4xl">From stardust to galaxy</h2>
        <p className="mt-4 max-w-[52ch] text-dust">Points set your level. A new season starts each semester, and the level you finish with stays on your profile.</p>
        <ol className="mt-12 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-4 lg:grid-cols-7">
          {TIERS.map((t) => <li key={t.id}><Emblem tier={t} size={120} /><p className="label mt-4">{t.name}</p><p className="text-sm text-dust">{t.min.toLocaleString("en-IN")} points</p></li>)}
        </ol>
      </section>
    </>
  );
}

import { Emblem, Bar, Progress } from "../components/art";
import { date, Load, PageHead } from "../components/ui";
import { Link } from "react-router";
import { TIERS } from "../../../shared/ranks";
import { useApi, useTitle } from "../lib/hooks";
import type { ScoreInfo } from "../lib/types";

export default function Rank() {
  useTitle("Explain my rank");
  const q = useApi<ScoreInfo>("/me/score");
  return (
    <>
      <PageHead title="Explain my rank">Your score is the sum of the lines below. Nothing else changes it, including AI feedback.</PageHead>
      <div className="wrap"><Load q={q} rows={8}>{(d) => (
        <>
          <div className="rounded-lg mb-10 grid gap-6 bg-panel p-6 md:grid-cols-[auto_1fr_auto] md:items-center"><Emblem tier={d.standing.tier} size={120} /><div><p className="head mb-4 text-3xl">{d.standing.tier.name}</p><Progress score={d.score} /></div><p className="md:text-right"><span className="head text-4xl">{d.score}</span><span className="label block text-dust">points in {d.season.name}</span></p></div>
          <p className="mb-8 max-w-[64ch] text-dust">{d.season.name} ends on {date(new Date(new Date(d.season.endsAt).getTime() - 1).toISOString())}. Your final rank is then saved to your profile and everyone starts the next season at zero.</p>
          <ul>{[...d.rules].sort((a, b) => b.earned - a.earned).map((r) => (
            <li key={r.id} className="grid gap-x-10 gap-y-3 border-t border-line py-6 md:grid-cols-12">
              <div className="md:col-span-5"><h2 className="text-xl">{r.name}</h2><p className="mt-1.5 text-dust">{r.how}</p></div>
              <div className="md:col-span-7">
                <p className="mb-2 flex items-baseline justify-between gap-4"><span className="shrink-0"><span className="head text-xl">{r.earned}</span> <span className="label text-dust">{r.id === "platform" ? "points" : `of ${r.cap}`}</span></span>{r.remaining > 0 ? <Link to={r.href} className="link label text-right">{r.improve}</Link> : <span className="label text-aurora">Limit reached</span>}</p>
                {r.id !== "platform" && <Bar value={Math.round((r.earned / r.cap) * 100)} label={`${r.name}: percent of the limit`} />}
                {r.lines.length > 0 && <ul className="mt-3">{r.lines.map((l, i) => <li key={i} className="flex justify-between gap-4 py-0.5"><span>{l.label} <span className="text-dust">{date(l.at)}</span></span><span className="label shrink-0">{l.points ? `+${l.points}` : "0, over the limit"}</span></li>)}</ul>}
              </div>
            </li>
          ))}</ul>
          <h2 className="mb-6 mt-10 text-2xl">All ranks</h2>
          <ol className="flex flex-wrap gap-y-8">{TIERS.map((t) => <li key={t.id} className={`w-1/2 sm:w-1/4 lg:w-[14.28%] ${t.id === d.standing.tier.id ? "text-sun" : ""}`}><Emblem tier={t} size={56} /><p className="head mt-3 text-base">{t.name}</p><p className="label text-dust">{t.min} points</p></li>)}</ol>
        </>
      )}</Load></div>
    </>
  );
}

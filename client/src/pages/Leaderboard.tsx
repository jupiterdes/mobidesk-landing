import { useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router";
import { BoardTable } from "../components/board";
import { Button, ButtonLink, Empty, Field, Load, PageHead, Pager, Select } from "../components/ui";
import { query } from "../lib/api";
import { useApi, useConfig, useMe, useTitle } from "../lib/hooks";
import type { Board, Filters } from "../lib/types";

export default function Leaderboard() {
  const { track = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const me = useMe();
  const demoOn = useConfig()?.features.demo;
  const valid = track === "developers" || track === "designers";
  useTitle(track === "designers" ? "Designer leaderboard" : "Developer leaderboard");
  const get = (k: string) => params.get(k) ?? "";
  const sample = get("sample");
  const filters = useApi<Filters>(valid ? `/filters${query({ track, sample })}` : null);
  const board = useApi<Board>(valid ? `/leaderboard/${track}${query({ college: get("college"), batch: get("batch"), skill: get("skill"), sort: get("sort"), season: get("season"), sample, page })}` : null);
  if (!valid) return <Navigate to="/leaderboard/developers" replace />;
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setPage(1); setParams(p, { replace: true }); };
  const active = ["college", "batch", "skill", "sort", "season"].some((k) => get(k));
  const improved = get("sort") === "improved";
  const clear = () => { setPage(1); setParams(sample ? { sample } : {}, { replace: true }); };
  return (
    <>
      <PageHead title={track} aside={!me?.isSample && demoOn && <Button small onClick={() => { setPage(1); setParams(sample ? {} : { sample: "1" }); }}>{sample ? "Show the real board" : "Show sample board"}</Button>}>
        {board.data ? `${board.data.season.name}${board.data.season.closed ? ", final standings" : ""}. ` : ""}{improved ? "Ranked by points gained since last season." : "Ranked by points earned this season."}
      </PageHead>
      <div className="wrap">
        <nav aria-label="Track" className="mb-6 flex border-b border-line">
          {(["developers", "designers"] as const).map((t) => <Link key={t} to={`/leaderboard/${t}${sample ? "?sample=1" : ""}`} onClick={() => setPage(1)} aria-current={t === track ? "page" : undefined} className="label min-h-11 border-b-4 border-transparent px-4 py-2.5 text-xl capitalize hover:border-grey aria-[current=page]:border-red">{t}</Link>)}
        </nav>
        <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Field label="Order"><Select value={get("sort")} onChange={(e) => set("sort", e.target.value)}><option value="">Highest score</option><option value="improved">Most improved</option></Select></Field>
          <Field label="College"><Select value={get("college")} onChange={(e) => set("college", e.target.value)}><option value="">All colleges</option>{filters.data?.colleges.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Select></Field>
          <Field label="Batch"><Select value={get("batch")} onChange={(e) => set("batch", e.target.value)}><option value="">All batches</option>{filters.data?.batches.map((b) => <option key={b} value={b}>{b}</option>)}</Select></Field>
          <Field label="Skill"><Select value={get("skill")} onChange={(e) => set("skill", e.target.value)}><option value="">All skills</option>{filters.data?.skills.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</Select></Field>
          <Field label="Season"><Select value={get("season")} onChange={(e) => set("season", e.target.value)}><option value="">Current season</option>{filters.data?.seasons.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</Select></Field>
        </div>
        <Load q={board} rows={8}>
          {(b) => b.rows.length ? (
            <><BoardTable rows={b.rows} me={me?.username} improved={improved} podium={page === 1} pinned={b.me} /><Pager page={page} size={b.size} total={b.total} onPage={setPage} /></>
          ) : active ? <Empty title="Nobody matches" action={<Button onClick={clear}>Clear filters</Button>}>{improved ? "This order needs scores from two seasons in a row." : "Try a wider set of filters."}</Empty>
            : <Empty title="First place is open" action={<ButtonLink to={me ? "/projects/new" : "/signup"} primary>{me ? "Add a project" : "Start your profile"}</ButtonLink>}>Nobody has scored this season. Publishing one project is enough to appear here.</Empty>}
        </Load>
      </div>
    </>
  );
}

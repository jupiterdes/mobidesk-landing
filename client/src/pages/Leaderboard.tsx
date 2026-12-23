import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router";
import { platformById } from "../../../shared/platforms";
import { BoardTable } from "../components/board";
import { Button, ButtonLink, Empty, Field, Load, PageHead, Pager, Select } from "../components/ui";
import { query } from "../lib/api";
import { useApi, useConfig, useMe, useTitle } from "../lib/hooks";
import type { Board, Filters } from "../lib/types";

const NARROW = ["college", "batch", "skill", "season"];
export default function Leaderboard() {
  const { track = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const me = useMe();
  const demoOn = useConfig()?.features.demo;
  const valid = track === "developers" || track === "designers";
  useTitle(track === "designers" ? "Designer leaderboard" : "Developer leaderboard");
  const get = (k: string) => params.get(k) ?? "";
  const sample = get("sample"), sort = get("sort"), platform = platformById(get("platform"));
  const [typed, setTyped] = useState(get("q"));
  const filters = useApi<Filters>(valid ? `/filters${query({ track, sample })}` : null);
  const board = useApi<Board>(valid ? `/leaderboard/${track}${query({ college: get("college"), batch: get("batch"), skill: get("skill"), season: get("season"), sort, platform: platform?.id, q: get("q"), sample, page })}` : null);
  const patch = (next: Record<string, string>) => { const p = new URLSearchParams(params); for (const [k, v] of Object.entries(next)) if (v) p.set(k, v); else p.delete(k); setPage(1); setParams(p, { replace: true }); };
  // Waits for a pause in typing, so the table does not jump on every key.
  useEffect(() => { if (typed.trim() === get("q")) return; const t = setTimeout(() => patch({ q: typed.trim() }), 300); return () => clearTimeout(t); });
  if (!valid) return <Navigate to="/leaderboard/developers" replace />;
  const narrowed = NARROW.filter((k) => get(k)).length;
  const active = narrowed > 0 || !!sort || !!platform || !!get("q");
  const improved = sort === "improved";
  const clear = () => { setPage(1); setTyped(""); setParams(sample ? { sample } : {}, { replace: true }); };
  const pick = (k: string, label: string, all: string, options: [string, string][]) => <Field label={label}><Select value={get(k)} onChange={(e) => patch({ [k]: e.target.value })}><option value="">{all}</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Select></Field>;
  return (
    <>
      <PageHead title="Leaderboard" aside={!me?.isSample && demoOn && <Button small onClick={() => { setPage(1); setParams(sample ? {} : { sample: "1" }); }}>{sample ? "Show the real board" : "Show sample board"}</Button>}>
        {board.data ? `${board.data.season.name}${board.data.season.closed ? ", final standings" : ""}. ` : ""}{platform ? `Ranked by ${platform.metric} on ${platform.name}.` : improved ? "Ranked by points gained since last season." : "Every connected account and verified project, added up."}
      </PageHead>
      <div className="wrap">
        <div className="grid items-end gap-x-4 gap-y-3 md:grid-cols-[auto_minmax(0,1fr)_16rem]">
          <nav aria-label="Track" className="flex w-fit rounded-full border border-line p-1">
            {(["developers", "designers"] as const).map((t) => <Link key={t} to={`/leaderboard/${t}${sample ? "?sample=1" : ""}`} onClick={() => { setPage(1); setTyped(""); }} aria-current={t === track ? "page" : undefined} className="tab capitalize">{t}</Link>)}
          </nav>
          <label className="relative"><span className="sr-only">Find someone by name</span><Search size={18} aria-hidden className="absolute left-3.5 top-3.5 text-dust" /><input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Find someone by name" className="field !pl-10" /></label>
          <Field label="Rank by"><Select value={platform?.id ?? sort} onChange={(e) => patch(e.target.value === "improved" ? { sort: "improved", platform: "" } : { sort: "", platform: e.target.value })}>
            <option value="">All points</option><option value="improved">Most improved</option>
            <optgroup label="One platform">{filters.data?.platforms.map((id) => <option key={id} value={id}>{platformById(id)!.name}</option>)}</optgroup>
          </Select></Field>
        </div>
        <details className="mb-8 mt-3" open={narrowed > 0 || undefined}>
          <summary className="label inline-flex min-h-11 items-center text-dust hover:text-star">Filter by college, batch, skill or season{narrowed > 0 && ` (${narrowed} chosen)`}</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {pick("college", "College", "All colleges", (filters.data?.colleges ?? []).map((c) => [c.slug, c.name]))}
            {pick("batch", "Batch", "All batches", (filters.data?.batches ?? []).map((b) => [String(b), String(b)]))}
            {pick("skill", "Skill", "All skills", (filters.data?.skills ?? []).map((s) => [s.slug, s.name]))}
            {pick("season", "Season", "Current season", (filters.data?.seasons ?? []).map((s) => [s.slug, s.name]))}
          </div>
        </details>
        <Load q={board} rows={8}>
          {(b) => b.rows.length ? (
            <><BoardTable rows={b.rows} me={me?.username} improved={improved} platform={platform?.id} pinned={get("q") ? null : b.me} /><Pager page={page} size={b.size} total={b.total} onPage={setPage} /></>
          ) : active ? <Empty title="Nobody matches" action={<Button onClick={clear}>Clear filters</Button>}>{improved ? "This order needs scores from two seasons in a row." : "Try a wider set of filters."}</Empty>
            : <Empty title="First place is open" action={<ButtonLink to={me ? "/accounts" : "/signup"} primary>{me ? "Connect an account" : "Create your profile"}</ButtonLink>}>Nobody has scored this season. One connected account is enough to appear here.</Empty>}
        </Load>
      </div>
    </>
  );
}

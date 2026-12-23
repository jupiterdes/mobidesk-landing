import { Link } from "react-router";
import type { BoardRow } from "../lib/types";
import { Emblem } from "./art";
import { Avatar, SampleTag } from "./ui";

const delta = (r: BoardRow) => (r.delta === null ? null : `${r.delta > 0 ? "+" : ""}${r.delta}`);

function Top({ r, me, improved }: { r: BoardRow; me: boolean; improved: boolean }) {
  const first = r.rank === 1;
  return (
    <li className={`cut relative grid content-between gap-6 overflow-hidden p-5 ${first ? "bg-bone text-navy sm:col-span-2 lg:col-span-6" : "bg-panel lg:col-span-3"} ${me ? "border-l-4 border-red" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <span className={`head ${first ? "text-[8.5rem]" : "text-[6rem]"}`}><span className="sr-only">Rank </span>{r.rank}</span>
        <span className={first ? "bg-navy p-3" : ""}><Emblem tier={r.tier} size={first ? 96 : 64} /></span>
      </div>
      <div className="flex min-w-0 items-end justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/u/${r.username}`} className={`head block hover:underline ${first ? "text-5xl" : "text-3xl"}`}>{r.name}</Link>
          <p className={`truncate ${first ? "" : "text-grey"}`}>{r.college ?? "College hidden"}</p>
        </div>
        <span className="shrink-0 whitespace-nowrap text-right"><span className={`head ${first ? "text-5xl" : "text-3xl"}`}>{improved ? delta(r) : r.score}</span><span className="label block text-sm">points</span></span>
      </div>
      {me && <span className="sr-only">This is you</span>}
    </li>
  );
}

export function BoardTable({ rows, me, improved = false, podium = true, pinned }: { rows: BoardRow[]; me?: string; improved?: boolean; podium?: boolean; pinned?: BoardRow | null }) {
  const top = podium ? rows.slice(0, 3) : [];
  const rest = rows.slice(top.length);
  const cells = "grid grid-cols-[2.6rem_1fr_auto] items-center gap-x-3 px-3 md:grid-cols-[4rem_minmax(0,5fr)_minmax(0,4fr)_7rem_6rem] md:gap-x-5 md:px-5";
  const line = (r: BoardRow) => (
    <li key={r.username} className={`${cells} min-h-14 border-b border-line py-1.5 hover:bg-panel ${r.username === me ? "border-l-4 border-l-red bg-panel pl-2 md:pl-4" : ""}`}>
      <span className="head translate-y-[2px] text-3xl"><span className="sr-only">Rank </span>{r.rank}</span>
      <span className="flex min-w-0 items-center gap-3">
        <Avatar of={r} size={38} />
        <span className="min-w-0"><Link to={`/u/${r.username}`} className="label block truncate text-lg hover:underline">{r.name}{r.username === me && <span className="text-red"> (you)</span>}</Link><span className="block truncate text-sm text-grey md:hidden">{r.college ?? "College hidden"}</span></span>
      </span>
      <span className="hidden truncate text-grey md:block">{r.college ?? "College hidden"}</span>
      <span className="hidden items-center gap-2 md:flex"><Emblem tier={r.tier} size={26} /><span className="label text-grey" aria-hidden>{r.tier.name}</span></span>
      <span className="text-right"><span className="head text-3xl">{improved ? delta(r) : r.score}</span></span>
    </li>
  );
  return (
    <div>
      {rows.some((r) => r.isSample) && <p className="mb-4 text-grey"><SampleTag className="mr-2" />Invented people and scores, shown so you can see how the board works.</p>}
      {top.length > 0 && <ol className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-12">{top.map((r) => <Top key={r.username} r={r} me={r.username === me} improved={improved} />)}</ol>}
      {rest.length > 0 && (
        <>
          <div aria-hidden className={`${cells} label border-b border-grey py-2 text-grey`}><span>Rank</span><span>Name</span><span className="hidden md:block">College</span><span className="hidden md:block">Tier</span><span className="text-right">{improved ? "Gained" : "Score"}</span></div>
          <ol>{rest.map(line)}</ol>
        </>
      )}
      {pinned && !rows.some((r) => r.username === pinned.username) && <div className="mt-4"><p className="label mb-2 text-grey">Your position</p><ol>{line(pinned)}</ol></div>}
    </div>
  );
}

import { Link } from "react-router";
import { levelOf, platformById, showValue } from "../../../shared/platforms";
import type { BoardRow } from "../lib/types";
import { Emblem } from "./art";
import { Chips } from "./platforms";
import { Avatar, SampleTag } from "./ui";

const MEDAL = ["bg-sun text-void", "bg-[#C9D3E6] text-void", "bg-[#C98B5E] text-void"];
const signed = (n: number | null) => (n === null ? "New" : `${n > 0 ? "+" : ""}${n}`);

/** A real table, so columns are announced. On small screens each row folds into two lines. */
export function BoardTable({ rows, me, improved = false, platform, pinned }: { rows: BoardRow[]; me?: string; improved?: boolean; platform?: string; pinned?: BoardRow | null }) {
  const p = platform ? platformById(platform) : undefined;
  const main = (r: BoardRow) => {
    if (!p) return improved ? signed(r.delta) : r.score.toLocaleString("en-IN");
    const v = r.accounts.find((a) => a.provider === p.id)?.value;
    return v === undefined ? "Hidden" : showValue(p, v);
  };
  const line = (r: BoardRow) => {
    const mine = r.username === me;
    const v = p && r.accounts.find((a) => a.provider === p.id)?.value;
    const td = "py-3 align-middle";
    return (
      <tr key={r.username} className={`border-b border-line ${mine ? "bg-[#26304c]" : "hover:bg-panel"}`}>
        <td className={`${td} w-12 pl-2 md:w-16 md:pl-4`}><span className={`num grid size-8 place-items-center rounded-full ${MEDAL[r.rank - 1] ?? ""}`}>{r.rank}</span></td>
        <td className={`${td} pr-4`}>
          <span className="flex min-w-0 items-center gap-3"><Avatar of={r} size={42} />
            <span className="min-w-0"><Link to={`/u/${r.username}`} className="label block break-words hover:underline">{r.name}{mine && <span className="text-sun"> (you)</span>}</Link><span className="block text-sm text-dust">{r.college ?? "College hidden"}</span></span>
          </span>
          <span className="mt-2.5 block md:hidden"><Chips list={r.accounts} max={3} /></span>
        </td>
        <td className={`${td} hidden pr-4 sm:table-cell`}><span className="flex items-center gap-2.5"><Emblem tier={r.tier} size={36} /><span aria-hidden>{r.tier.name}</span></span></td>
        <td className={`${td} hidden pr-4 md:table-cell`}>{p ? <span>{v === undefined ? "" : levelOf(p, v).level[1]}</span> : <Chips list={r.accounts} />}</td>
        {!p && !improved && <td className={`${td} num tabular-nums hidden pr-4 text-right lg:table-cell ${r.delta && r.delta > 0 ? "text-aurora" : "text-dust"}`}>{signed(r.delta)}</td>}
        <td className={`${td} num tabular-nums pr-2 text-right text-lg md:pr-4`}>{main(r)}</td>
      </tr>
    );
  };
  const last = p ? p.metric : improved ? "Gained" : "Points";
  const outside = pinned && !rows.some((r) => r.username === pinned.username) ? pinned : null;
  return (
    <div>
      {rows.some((r) => r.isSample) && <p className="mb-4 text-dust"><SampleTag className="mr-2" />Invented people and numbers, shown so you can see how this works.</p>}
      <table className="w-full border-collapse text-left">
        <thead><tr className="border-b border-line text-sm text-dust [&>th]:py-2.5 [&>th]:font-medium">
          <th className="pl-2 md:pl-4">Rank</th><th>Name</th><th className="hidden sm:table-cell">Level</th><th className="hidden md:table-cell">{p ? `Level on ${p.name}` : "Best platforms"}</th>{!p && !improved && <th className="hidden pr-4 text-right lg:table-cell">Since last season</th>}<th className="pr-2 text-right first-letter:uppercase md:pr-4">{last}</th>
        </tr></thead>
        <tbody>{rows.map(line)}{outside && <><tr><td colSpan={6} className="px-4 pb-2 pt-6 text-sm text-dust">Your position</td></tr>{line(outside)}</>}</tbody>
      </table>
    </div>
  );
}

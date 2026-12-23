import { Link } from "react-router";
import { levelOf, platformById, showValue } from "../../../shared/platforms";
import type { BoardRow } from "../lib/types";
import { Emblem } from "./art";
import { Logos } from "./platforms";
import { Avatar, SampleTag } from "./ui";

const signed = (n: number | null) => (n === null ? "New" : `${n > 0 ? "+" : ""}${n}`);

/** A real table, so columns are announced. The first three rows are larger. */
export function BoardTable({ rows, me, improved = false, platform, pinned }: { rows: BoardRow[]; me?: string; improved?: boolean; platform?: string; pinned?: BoardRow | null }) {
  const p = platform ? platformById(platform) : undefined;
  const main = (r: BoardRow) => {
    if (!p) return improved ? signed(r.delta) : r.score.toLocaleString("en-IN");
    const v = r.accounts.find((a) => a.provider === p.id)?.value;
    return v === undefined ? "Hidden" : showValue(p, v);
  };
  const line = (r: BoardRow) => {
    const mine = r.username === me, top = r.rank <= 3;
    const v = p && r.accounts.find((a) => a.provider === p.id)?.value;
    const td = `${top ? "py-4 md:py-5" : "py-3"} align-middle`;
    return (
      <tr key={r.username} className={`border-b border-line ${mine ? "bg-[#1c1b18]" : "hover:bg-panel"}`}>
        <td className={`${td} head w-9 pl-1 md:w-20 md:pl-4 ${top ? "text-2xl text-sun md:text-3xl" : "text-dust"}`}>{r.rank}</td>
        <td className={`${td} pr-4`}>
          <span className="flex min-w-0 items-center gap-3.5"><Avatar of={r} size={top ? 52 : 40} />
            <span className="min-w-0"><Link to={`/u/${r.username}`} className={`label block break-words hover:underline ${top ? "md:text-lg" : ""}`}>{r.name}{mine && <span className="text-sun"> (you)</span>}</Link><span className="block text-sm text-dust">{r.college ?? "College hidden"}</span></span>
          </span>
        </td>
        <td className={`${td} hidden pr-6 md:table-cell`}>{p ? <span>{v === undefined ? "" : levelOf(p, v).level[1]}</span> : <Logos list={r.accounts} />}</td>
        <td className={`${td} hidden pr-4 sm:table-cell`}><span className="flex items-center gap-3"><Emblem tier={r.tier} size={32} /><span aria-hidden className="text-dust">{r.tier.name}</span></span></td>
        <td className={`${td} head whitespace-nowrap pr-1 text-right md:pr-4 ${top ? "text-xl md:text-2xl" : "text-lg"}`}>{main(r)}</td>
      </tr>
    );
  };
  const last = p ? p.metric : improved ? "Gained" : "Points";
  const outside = pinned && !rows.some((r) => r.username === pinned.username) ? pinned : null;
  return (
    <div>
      {rows.some((r) => r.isSample) && <p className="mb-5 text-sm text-dust"><SampleTag className="mr-2" />Invented people and numbers, shown so you can see how this works.</p>}
      <table className="w-full border-collapse text-left">
        <thead><tr className="border-b border-line text-sm text-dust [&>th]:py-2.5 [&>th]:font-normal">
          <th className="pl-1 md:pl-4"><span className="sr-only md:not-sr-only">Rank</span></th><th>Name</th><th className="hidden md:table-cell">{p ? `Level on ${p.name}` : "Accounts"}</th><th className="hidden sm:table-cell">Level</th><th className="pr-1 text-right first-letter:uppercase md:pr-4">{last}</th>
        </tr></thead>
        <tbody>{rows.map(line)}{outside && <><tr><td colSpan={5} className="px-4 pb-2 pt-6 text-sm text-dust">Your position</td></tr>{line(outside)}</>}</tbody>
      </table>
    </div>
  );
}

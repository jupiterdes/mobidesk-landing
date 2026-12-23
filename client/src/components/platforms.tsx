import { levelOf, platformById, showValue, isTiered } from "../../../shared/platforms";
import { badgeById, LEVEL_NAMES } from "../../../shared/badges";
import type { Account, BadgeCount, BoardRow } from "../lib/types";
import { Badge, Bar, Planet } from "./art";
import { date, Out } from "./ui";

const checked = (a: Account) => `${a.checkedBy ? `Confirmed by ${a.checkedBy}` : "Synced"} ${date(a.refreshedAt)}`;

/** One line per platform: who, which level, how far to the next, and what it is worth here. */
export function AccountList({ list, actions }: { list: Account[]; actions?: (a: Account) => React.ReactNode }) {
  return (
    <ul className="divide-y divide-line">
      {list.map((a) => {
        const p = platformById(a.provider)!;
        const { level, next } = levelOf(p, a.value);
        const named = isNaN(parseInt(level[1])) || level[1].includes("star");
        return (
          <li key={a.provider} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-4 md:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,1.2fr)_5.5rem]">
            <Planet id={a.provider} size={44} />
            <div className="min-w-0"><p className="label">{p.name}</p><p className="truncate text-sm">{a.url ? <Out href={a.url}>{a.handle}</Out> : <span className="text-dust">{a.handle}</span>}</p></div>
            <div className="order-last col-span-3 min-w-0 md:order-none md:col-span-1">
              <p className="mb-1.5 flex justify-between gap-3 text-sm"><span><span className="num text-base">{showValue(p, a.value)}</span>{!isTiered(p) && ` ${p.metric}`}</span>{named && !isTiered(p) && <span className="text-dust">{level[1]}</span>}</p>
              <Bar tone="ice" value={next ? Math.min(100, Math.round(((a.value - level[0]) / (next[0] - level[0])) * 100)) : 100} label={`${p.name}: progress to the next level`} />
              <p className="mt-1.5 text-sm text-dust">{next ? isTiered(p) ? `Next tier: ${next[1]}. ` : `${(next[0] - a.value).toLocaleString("en-IN")} to ${next[1].includes("+") ? next[1].replace("+", "") : next[1]}. ` : "Highest level. "}{checked(a)}</p>
            </div>
            <p className="text-right"><span className={`num text-xl ${a.current ? "" : "text-dust"}`}>{a.current ? a.points : 0}</span><span className="block text-sm text-dust">points</span></p>
            {(!a.current || actions) && <div className="col-span-3 flex flex-wrap items-center gap-3 md:col-span-3 md:col-start-2">{!a.current && <p className="text-sm text-sun">Checked in an earlier season. Send the number again to count it now.</p>}{actions?.(a)}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** The planets on a leaderboard row. Screen readers get the platform names and numbers. */
export function Chips({ list, max = 4 }: { list: BoardRow["accounts"]; max?: number }) {
  if (!list.length) return <span className="text-sm text-dust">No accounts shown</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {list.slice(0, max).map((a) => { const p = platformById(a.provider)!; return <span key={a.provider} title={`${p.name}: ${showValue(p, a.value)}`} className="flex items-center gap-1.5 text-sm"><Planet id={a.provider} size={24} /><span className="sr-only">{p.name}</span><span className="num">{showValue(p, a.value)}</span></span>; })}
      {list.length > max && <span className="text-sm text-dust">+{list.length - max}<span className="sr-only"> more platforms</span></span>}
    </span>
  );
}

export function BadgeGrid({ list, owner }: { list: BadgeCount[]; owner: boolean }) {
  const shown = owner ? [...list].sort((a, b) => b.level - a.level) : list.filter((b) => b.level > 0).sort((a, b) => b.level - a.level);
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 xl:grid-cols-4">
      {shown.map((b) => {
        const def = badgeById(b.id);
        const next = def.levels[b.level];
        return (
          <li key={b.id} className="grid content-start justify-items-start gap-2"><Badge id={b.id} level={b.level} />
            <p className="label">{def.name}<span className="block text-sm font-normal text-dust">{LEVEL_NAMES[b.level]}</span></p>
<p className="text-sm text-dust"><span className="inline-block first-letter:uppercase">{def.what}: {b.count}</span>{owner && next !== undefined && `. ${LEVEL_NAMES[b.level + 1]} at ${next}.`}</p>
          </li>
        );
      })}
    </ul>
  );
}

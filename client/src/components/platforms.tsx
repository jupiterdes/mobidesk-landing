import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { badgeById, LEVEL_NAMES } from "../../../shared/badges";
import { isTiered, levelOf, platformById, showValue } from "../../../shared/platforms";
import type { Account, BadgeCount, BoardRow } from "../lib/types";
import { Badge, Bar, PlatformLogo } from "./art";
import { date, Out } from "./ui";

const checked = (a: Account) => `${a.checkedBy ? `Confirmed by ${a.checkedBy}` : "Synced"}, ${date(a.refreshedAt)}`;

/** One line per platform. With `actions` it is the owner's page, which adds the way to the next level. */
export function AccountList({ list, actions, detail = false }: { list: Account[]; actions?: (a: Account) => ReactNode; detail?: boolean }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {list.map((a) => {
        const p = platformById(a.provider)!;
        const { level, next } = levelOf(p, a.value);
        // Names such as Expert say something the number does not. "1,000+" does not.
        const named = !isTiered(p) && !/\+$|^Starting/.test(level[1]);
        return (
          <li key={a.provider} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-5 sm:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_5rem]">
            <PlatformLogo id={a.provider} />
            <div className="min-w-0"><p className="label">{p.name}</p><p className="truncate text-sm text-dust">{a.url ? <Out href={a.url} className="hover:text-star hover:underline">{a.handle}</Out> : a.handle}</p></div>
            <div className="order-last col-span-2 col-start-2 min-w-0 sm:order-none sm:col-span-1 sm:col-start-auto">
              <p><span className="num">{showValue(p, a.value)}</span> <span className="text-dust">{named ? level[1] : isTiered(p) ? "" : p.metric}</span></p>
              <p className="flex items-center gap-1.5 text-sm text-dust"><Check size={14} strokeWidth={3} className="shrink-0 text-aurora" aria-hidden />{checked(a)}</p>
            </div>
            <p className="text-right"><span className={`head text-2xl ${a.current ? "" : "text-dust"}`}>{a.current ? a.points : 0}</span><span className="block text-xs text-dust">points</span></p>
            {(detail || !a.current || actions) && (
              <div className="order-last col-[2/-1] grid gap-3">
                {detail && next && <div className="max-w-md"><Bar value={Math.min(100, Math.round(((a.value - level[0]) / (next[0] - level[0])) * 100))} label={`${p.name}: progress to the next level`} /><p className="mt-1.5 text-sm text-dust">{isTiered(p) ? `Next tier: ${next[1]}` : `${(next[0] - a.value).toLocaleString("en-IN")} to ${next[1].replace("+", "")}`}, worth {next[2]} points</p></div>}
                {!a.current && <p className="text-sm text-sun">Checked in an earlier season. Send the number again to count it now.</p>}
                {actions && <div className="flex flex-wrap gap-2">{actions(a)}</div>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Platform logos on a leaderboard row. The name and number are in the tooltip and read to screen readers. */
export function Logos({ list, max = 5 }: { list: BoardRow["accounts"]; max?: number }) {
  if (!list.length) return <span className="text-sm text-dust">None shown</span>;
  return (
    <span className="flex items-center gap-3.5">
      {list.slice(0, max).map((a) => { const p = platformById(a.provider)!; return <span key={a.provider} title={`${p.name}: ${showValue(p, a.value)}`}><PlatformLogo id={a.provider} size={20} /><span className="sr-only">{p.name}</span><span className="sr-only">{showValue(p, a.value)}</span></span>; })}
      {list.length > max && <span className="text-sm text-dust">+{list.length - max}<span className="sr-only"> more platforms</span></span>}
    </span>
  );
}

export function BadgeGrid({ list, owner }: { list: BadgeCount[]; owner: boolean }) {
  const shown = list.filter((b) => owner || b.level > 0).sort((a, b) => b.level - a.level);
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4">
      {shown.map((b) => {
        const def = badgeById(b.id);
        const next = def.levels[b.level];
        return (
          <li key={b.id} className="grid content-start justify-items-start gap-3"><Badge id={b.id} level={b.level} />
            <p className="label">{def.name}{b.level > 0 && <span className="font-normal text-dust"> {LEVEL_NAMES[b.level]}</span>}<span className="mt-0.5 block text-sm font-normal text-dust"><span className="block first-letter:uppercase">{def.what}: {b.count}</span>{owner && next !== undefined && <span className="block">{LEVEL_NAMES[b.level + 1]} at {next}</span>}</span></p>
          </li>
        );
      })}
    </ul>
  );
}

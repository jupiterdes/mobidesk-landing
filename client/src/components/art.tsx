import { badgeArt, badgeById, LEVEL_NAMES } from "../../../shared/badges";
import { bannerSvg } from "../../../shared/banners";
import { C, LOGO_ART } from "../../../shared/brand";
import { platformById, PLATFORM_MAX } from "../../../shared/platforms";
import { emblemArt, tierProgress, type Tier } from "../../../shared/ranks";

// All artwork below comes from constants in shared/, never from users.
export const Logo = ({ size = 34 }: { size?: number }) => <svg viewBox="0 0 40 40" height={size} width={size} aria-hidden dangerouslySetInnerHTML={{ __html: LOGO_ART }} />;
export const Emblem = ({ tier, size = 96, className }: { tier: Pick<Tier, "id" | "name">; size?: number; className?: string }) => (
  <svg viewBox="0 0 96 96" width={size} height={size} role="img" aria-label={`${tier.name} rank`} className={`shrink-0 ${className ?? ""}`} dangerouslySetInnerHTML={{ __html: emblemArt(tier.id) }} />
);
export const Badge = ({ id, level, size = 84 }: { id: string; level: number; size?: number }) => (
  <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${badgeById(id).name} badge, ${LEVEL_NAMES[level]}`} className="shrink-0" dangerouslySetInnerHTML={{ __html: badgeArt(id, level) }} />
);
export const Banner = ({ id, className }: { id: string; className?: string }) => <img src={`data:image/svg+xml,${encodeURIComponent(bannerSvg(id))}`} alt="" className={`object-cover object-right ${className ?? ""}`} />;

/** Our own mark for a platform: a planet with its initials. We do not use other companies' logos. */
export const Planet = ({ id, size = 40 }: { id: string; size?: number }) => {
  const p = platformById(id)!;
  return <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="shrink-0"><circle cx="20" cy="20" r="20" fill={p.color} /><text x="20" y="25.5" textAnchor="middle" fontSize="16" fontWeight="700" fill={C.void}>{p.short}</text></svg>;
};

const RINGS = [112, 188, 262];
/** The centre is a person. Every connected platform circles it, and with points given, the best ones are closest and largest. */
export function OrbitMap({ items, centre, className }: { items: { id: string; points?: number }[]; centre: string; className?: string }) {
  const n = items.length;
  const inner = n <= 3 ? n : Math.max(3, Math.round(n * 0.2));
  const middle = n <= 3 ? 0 : Math.min(n - inner, Math.max(2, Math.round(n * 0.35)));
  const groups = [items.slice(0, inner), items.slice(inner, inner + middle), items.slice(inner + middle)];
  return (
    <svg viewBox="0 0 600 600" className={className} aria-hidden style={{ "--c": "300px" } as React.CSSProperties}>
      {RINGS.map((r, i) => (i === 0 || groups[i]!.length > 0) && <circle key={r} cx="300" cy="300" r={r} fill="none" stroke={C.line} strokeWidth="2" />)}
      <circle cx="300" cy="300" r="52" fill={C.sun} /><text x="300" y="309" textAnchor="middle" fontSize="26" fill={C.void} className="head">{centre}</text>
      {groups.flatMap((g, ring) => g.map((x, i) => {
        const p = platformById(x.id)!;
        const a = ((i * 360) / g.length + [-60, -8, 24][ring]!) * (Math.PI / 180);
        const cx = 300 + RINGS[ring]! * Math.cos(a), cy = 300 + RINGS[ring]! * Math.sin(a);
        const r = x.points === undefined ? 29 : 21 + (x.points / PLATFORM_MAX) * 17;
        return (
          <g key={x.id} className="orbit" style={{ "--d": `${ring * 90 + i * 40}ms` } as React.CSSProperties}>
            <g style={{ transformOrigin: `${cx}px ${cy}px` }}><circle cx={cx} cy={cy} r={r + 7} fill={C.void} /><circle cx={cx} cy={cy} r={r} fill={p.color} /><text x={cx} y={cy + r * 0.27} textAnchor="middle" fontSize={r * 0.78} fontWeight="700" fill={C.void}>{p.short}</text></g>
          </g>
        );
      }))}
    </svg>
  );
}

export function Bar({ value, label, tone = "sun" }: { value: number; label: string; tone?: "sun" | "ice" }) {
  return <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-line"><div className={`h-full rounded-full ${tone === "sun" ? "bg-sun" : "bg-ice"}`} style={{ width: `${value}%` }} /></div>;
}
export function Progress({ score }: { score: number }) {
  const { next, percent, toNext } = tierProgress(score);
  return (
    <div className="grid gap-2">
      <Bar value={percent} label={next ? `Progress to ${next.name}` : "Top rank reached"} />
      <p className="text-dust">{next ? `${toNext} points to ${next.name}` : "Top rank reached"}</p>
    </div>
  );
}

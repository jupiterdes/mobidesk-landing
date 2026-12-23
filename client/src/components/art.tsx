import { bannerSvg } from "../../../shared/banners";
import { LOGO_PATHS } from "../../../shared/brand";
import { emblemArt, tierProgress, type Tier } from "../../../shared/ranks";

export const Logo = ({ size = 34 }: { size?: number }) => (
  <svg viewBox="0 0 36 40" height={size} width={(size * 36) / 40} aria-hidden>{LOGO_PATHS.map((p) => <path key={p.d} d={p.d} fill={p.fill} />)}</svg>
);
// Emblem and banner markup comes from constants in shared/, never from users.
export const Emblem = ({ tier, size = 96, className }: { tier: Pick<Tier, "id" | "name">; size?: number; className?: string }) => (
  <svg viewBox="0 0 96 96" width={size} height={size} role="img" aria-label={`${tier.name} rank`} className={`shrink-0 ${className ?? ""}`} dangerouslySetInnerHTML={{ __html: emblemArt(tier.id) }} />
);
export const Banner = ({ id, className }: { id: string; className?: string }) => <img src={`data:image/svg+xml,${encodeURIComponent(bannerSvg(id))}`} alt="" className={`object-cover object-right ${className ?? ""}`} />;

export function Bar({ value, label, tone = "red" }: { value: number; label: string; tone?: "red" | "bone" }) {
  return <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 bg-line"><div className={`h-full ${tone === "red" ? "bg-red" : "bg-bone"}`} style={{ width: `${value}%` }} /></div>;
}
export function Progress({ score }: { score: number }) {
  const { next, percent, toNext } = tierProgress(score);
  return (
    <div className="grid gap-2">
      <Bar value={percent} label={next ? `Progress to ${next.name}` : "Top rank reached"} />
      <p className="label text-grey">{next ? `${toNext} points to ${next.name}` : "Top rank reached"}</p>
    </div>
  );
}

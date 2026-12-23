import { badgeById, badgePhoto, LEVEL_NAMES, METALS } from "../../../shared/badges";
import { bannerPhoto } from "../../../shared/banners";
import { LOGO_ART } from "../../../shared/brand";
import { LOGOS } from "../../../shared/logos";
import { levelPhoto, tierProgress, type Tier } from "../../../shared/ranks";

export const Logo = ({ size = 34 }: { size?: number }) => <svg viewBox="0 0 40 40" height={size} width={size} aria-hidden dangerouslySetInnerHTML={{ __html: LOGO_ART }} />;
/** The official logo of a platform, in its own colour. Always shown next to its name or with a text alternative. */
export const PlatformLogo = ({ id, size = 28 }: { id: string; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className="shrink-0" fill={LOGOS[id]!.color}><path d={LOGOS[id]!.path} /></svg>;

/** Levels are round photos. */
export const Emblem = ({ tier, size = 96, className = "" }: { tier: Pick<Tier, "id" | "name">; size?: number; className?: string }) => (
  <img src={`/space/${levelPhoto(tier.id)}`} width={size} height={size} alt={`${tier.name} level`} className={`shrink-0 rounded-full bg-void ${className}`} style={{ width: size, height: size }} />
);
/** Badges are photos in a metal frame, so they are never mistaken for a level. */
export const Badge = ({ id, level, size = 84 }: { id: string; level: number; size?: number }) => (
  <img src={`/space/${badgePhoto(id)}`} width={size} height={size} loading="lazy" alt={`${badgeById(id).name} badge, ${LEVEL_NAMES[level]}`} className={`shrink-0 rounded-[24%] border-2 p-[3px] ${level ? "" : "opacity-35 grayscale"}`} style={{ width: size, height: size, borderColor: METALS[level] }} />
);
export const Banner = ({ id, className = "" }: { id: string; className?: string }) => <img src={`/space/${bannerPhoto(id)}`} alt="" className={`object-cover ${className}`} />;

export function Bar({ value, label }: { value: number; label: string }) {
  return <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-1 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-star" style={{ width: `${value}%` }} /></div>;
}
export function Progress({ score }: { score: number }) {
  const { next, percent, toNext } = tierProgress(score);
  return (
    <div className="grid gap-2">
      <Bar value={percent} label={next ? `Progress to ${next.name}` : "Top level reached"} />
      <p className="text-sm text-dust">{next ? `${toNext} points to ${next.name}` : "Top level reached"}</p>
    </div>
  );
}

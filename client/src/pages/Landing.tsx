import { Link } from "react-router";
import { emblemArt, TIERS } from "../../../shared/ranks";
import { RULES } from "../../../shared/scoring";
import { Emblem } from "../components/art";
import { BoardTable } from "../components/board";
import { ButtonLink, Load } from "../components/ui";
import { useApi, useConfig, useMe, useTitle } from "../lib/hooks";
import type { Board } from "../lib/types";

interface Scene { w: number; h: number; size: number; baseline: number; slabs: [x: number, top: number, width: number][]; emblem: number; className: string }
const WIDE: Scene = { w: 1288, h: 660, size: 316, baseline: 344, slabs: [[620, 466, 176], [842, 262, 176], [1064, 58, 176]], emblem: 104, className: "hidden md:block" };
const TALL: Scene = { w: 328, h: 330, size: 80.5, baseline: 92, slabs: [[92, 186, 68], [174, 112, 68], [256, 38, 68]], emblem: 44, className: "md:hidden" };
const slab = ([x, top, w]: Scene["slabs"][number], h: number) => `M${x} ${h} V${top + w * 0.7} L${x + w} ${top} V${h} Z`;

/** The hero: three slabs climb through the name, and letters turn navy where they cross red. */
function Hero({ s }: { s: Scene }) {
  const id = `red-${s.w}`;
  const last = s.slabs[2]!;
  const word = (fill: string, clip?: string) => <text x={-s.size * 0.02} y={s.baseline} fontSize={s.size} fill={fill} clipPath={clip} className="font-head font-semibold">RANKERRRZ</text>;
  const art = ["specialist", "architect", "principal"];
  const mark = s.emblem * 1.42;
  return (
    <svg viewBox={`0 0 ${s.w} ${s.h}`} className={`w-full ${s.className}`} aria-hidden>
      <clipPath id={id}><path d={slab(last, s.h)} /></clipPath>
      {s.slabs.map((x, i) => <path key={i} d={slab(x, s.h)} fill={["#1B2733", "#2A3947", "#FF4655"][i]} />)}
      {word("#ECE8E1")}{word("#0F1923", `url(#${id})`)}
      {s.slabs.map(([x, , w], i) => {
        const cx = x + w / 2, y = s.h - s.emblem * 1.62;
        return (
          <g key={i}>
            {i === 2 && <image href="/assets/kenney/selector.png" x={cx - mark / 2} y={y + s.emblem / 2 - mark / 2} width={mark} height={mark} />}
            <g transform={`translate(${cx - s.emblem / 2} ${y}) scale(${s.emblem / 96})`} dangerouslySetInnerHTML={{ __html: emblemArt(art[i]!) }} />
          </g>
        );
      })}
      <image href="/assets/kenney/crosshair.png" x={last[0] - s.emblem * 0.62} y={last[1] - s.emblem * 0.1} width={s.emblem * 0.5} height={s.emblem * 0.5} />
    </svg>
  );
}

function Preview() {
  const real = useApi<Board>("/leaderboard/developers");
  const config = useConfig();
  const useReal = !real.data || real.data.total >= 5 || !config?.features.demo;
  const sample = useApi<Board>(useReal ? null : "/leaderboard/developers?sample=1");
  const me = useMe();
  return (
    <Load q={useReal ? real : sample} rows={6}>
      {(b) => b.rows.length ? <BoardTable rows={b.rows.slice(0, 7)} me={me?.username} /> : <p className="border-l-4 border-red bg-panel p-5 text-lg">Nobody has scored this season yet. The first published project takes first place.</p>}
    </Load>
  );
}

export default function Landing() {
  useTitle("Rankerrrz");
  const me = useMe();
  const season = useConfig()?.season;
  return (
    <>
      <section className="wrap relative pt-4 md:pt-2">
        <h1 className="sr-only">Rankerrrz</h1>
        <Hero s={WIDE} /><Hero s={TALL} />
        <div className="mt-6 pb-8 max-w-[34rem] lg:pb-0 lg:absolute lg:bottom-8 lg:left-4 lg:mt-0 lg:max-w-[36%]">
          <p className="text-xl leading-snug lg:text-2xl">College developers and designers show real work, earn a rank from verified proof and find teammates.</p>
          <ButtonLink to={me ? "/dashboard" : "/signup"} primary className="mt-5">{me ? "Open your dashboard" : "Start your profile"}</ButtonLink>
        </div>
      </section>

      <section className="border-t border-line pt-12 md:pt-16">
        <div className="wrap">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><h2 className="text-6xl md:text-8xl">{season?.name ?? "This season"}</h2><Link to="/leaderboard/developers" className="link label text-lg">See the full leaderboard</Link></div>
          <Preview />
        </div>
      </section>

      <section className="mt-20 bg-bone text-navy">
        <div className="wrap grid gap-10 py-14 md:grid-cols-12 md:py-20">
          <div className="md:col-span-5"><h2 className="text-6xl md:text-8xl">Proof before points</h2><p className="mt-5 max-w-[42ch] text-lg">Most points need someone else to confirm the work: a mentor, a teammate or a connected account. Every score can be opened to see where it came from.</p></div>
          <dl className="md:col-span-7">
            {RULES.slice(0, 6).map((r) => <div key={r.id} className="grid grid-cols-[1fr_auto] items-baseline gap-4 border-t border-navy py-3"><dt className="label text-xl">{r.name}</dt><dd className="head text-3xl">{r.points ? `${r.points} each` : `up to ${r.cap}`}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="wrap pt-20">
        <h2 className="text-6xl md:text-8xl">Seven ranks</h2>
        <p className="mt-4 max-w-[52ch] text-lg text-grey">Each semester starts a new season at zero. The rank you finish with stays on your profile.</p>
        <ol className="mt-10 flex flex-wrap gap-y-10">
          {TIERS.map((t) => <li key={t.id} className="w-1/2 border-l border-line pl-4 sm:w-1/4 lg:w-[14.28%]"><Emblem tier={t} size={76} /><p className="head mt-4 text-3xl">{t.name}</p><p className="label text-grey">{t.min} points</p></li>)}
        </ol>
      </section>
    </>
  );
}

import { useId, useState } from "react";
import { Link } from "react-router";
import type { Project } from "../lib/types";
import { SampleTag, VerifiedTag } from "./ui";

export const ProjectCard = ({ p, lead = false }: { p: Project; lead?: boolean }) => (
  <article className={`cut relative flex flex-col bg-panel ${lead ? "md:grid md:grid-cols-2" : ""}`}>
    {p.cover && <img src={p.cover} alt="" loading="lazy" className={`aspect-[3/2] w-full object-cover ${lead ? "md:h-full" : ""}`} />}
    <div className={`flex flex-1 flex-col p-5 ${lead && !p.cover ? "md:col-span-2" : ""}`}>
      <h3 className={lead ? "text-5xl" : "text-4xl"}><Link to={`/p/${p.id}`} className="after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-bone">{p.title}</Link></h3>
      <p className="mt-2 max-w-[52ch]">{p.summary}</p>
      {p.stack.length > 0 && <p className="label mt-3 text-grey">{p.stack.slice(0, 6).join(" / ")}</p>}
      <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-4"><VerifiedTag v={p.verified} />{p.owner.isSample && <SampleTag />}</p>
    </div>
  </article>
);

/** Works with mouse, touch and arrow keys, because the control is a native range input. */
export function BeforeAfter({ before, after, title }: { before: string; after: string; title: string }) {
  const [at, setAt] = useState(50);
  const id = useId();
  return (
    <figure>
      <div className="relative overflow-hidden bg-panel">
        <img src={after} alt={`${title}, after`} className="block w-full" />
        <img src={before} alt={`${title}, before`} className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
        <div aria-hidden className="absolute inset-y-0 w-1 -translate-x-1/2 bg-red" style={{ left: `${at}%` }}><span className="label absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-red px-2 py-1.5 text-navy">{"< >"}</span></div>
        <span aria-hidden className="label absolute bottom-0 left-0 bg-navy px-3 py-1.5">Before</span><span aria-hidden className="label absolute bottom-0 right-0 bg-navy px-3 py-1.5">After</span>
        <input id={id} type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="Compare before and after" aria-valuetext={`${at}% before`} className="absolute inset-0 size-full cursor-ew-resize opacity-0" />
      </div>
      <figcaption className="mt-2 text-grey">Drag the handle, or focus the image and use the arrow keys.</figcaption>
    </figure>
  );
}

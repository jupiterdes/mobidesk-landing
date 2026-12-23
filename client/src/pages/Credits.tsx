import { CREDITS } from "../../../shared/credits";
import { PageHead } from "../components/ui";
import { useTitle } from "../lib/hooks";

export default function Credits() {
  useTitle("Credits");
  return (
    <>
      <PageHead title="Credits">Work by other people that Rankerrrz uses, and the artwork made for it. Emblems, logo, banners, hero and sample screens are hand-written SVG. No image generator was used.</PageHead>
      <ul className="wrap">{CREDITS.map((c) => (
        <li key={c.asset} className="grid gap-x-10 gap-y-3 border-t border-line py-6 md:grid-cols-12"><h2 className="text-3xl md:col-span-4">{c.asset}</h2>
          <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2 md:col-span-8">{([["Creator", c.creator], ["Used in", c.where], ["Source", <a key="s" href={c.source} className="link break-all" target="_blank" rel="noreferrer">{c.source.replace("https://", "")}</a>], ["Licence", <a key="l" href={c.licenceUrl} className="link" target="_blank" rel="noreferrer">{c.licence}</a>]] as const).map(([t, d]) => <div key={t}><dt className="label text-grey">{t}</dt><dd>{d}</dd></div>)}</dl>
        </li>
      ))}</ul>
    </>
  );
}

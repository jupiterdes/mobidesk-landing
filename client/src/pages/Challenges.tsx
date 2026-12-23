import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { challengeSchema } from "../../../shared/schemas";
import { useSample } from "../components/sample";
import { Area, Button, Empty, Field, FormError, Input, Load, Modal, PageHead, Select } from "../components/ui";
import { api, query } from "../lib/api";
import { useApi, useForm, useMe, useTitle } from "../lib/hooks";
import type { ChallengeCard } from "../lib/types";
import { left, PLACE } from "../components/time";

export default function Challenges() {
  useTitle("Challenges");
  const me = useMe();
  const sample = useSample();
  const [open, setOpen] = useState(false);
  const q = useApi<{ challenges: ChallengeCard[] }>(`/challenges${query({ sample: sample.on && 1 })}`);
  const staff = me && me.role !== "STUDENT";
  return (
    <>
      <PageHead title="Challenges" aside={<>{staff && <Button primary onClick={() => setOpen(true)}>Set a challenge</Button>}{sample.toggle}</>}>One coding and one design brief each week. Entering earns 15 points. Mentors pick the winners after it closes.</PageHead>
      <div className="wrap">{sample.note}<Load q={q}>{(d) => {
        const live = d.challenges.filter((c) => c.phase === "open"), later = d.challenges.filter((c) => c.phase === "upcoming"), past = d.challenges.filter((c) => c.phase === "closed");
        return (
          <>
            {live.length ? <div className="grid gap-4 lg:grid-cols-2">{live.map((c) => (
              <article key={c.id} className={`cut relative flex flex-col p-6 md:p-8 ${c.kind === "CODING" ? "bg-red text-navy" : "bg-bone text-navy"}`}>
                <p className="label flex justify-between text-xl"><span>{c.kind === "CODING" ? "Coding" : "Design"}</span><span>{left(c.endsAt)}</span></p>
                <h2 className="mt-10 text-6xl md:text-8xl"><Link to={`/challenges/${c.id}${sample.suffix}`} className="after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-8 focus-visible:after:outline-navy">{c.title}</Link></h2>
                <p className="mt-4 line-clamp-3 max-w-[52ch] text-lg">{c.brief}</p><p className="label mt-auto pt-8 text-xl">{c.entries} {c.entries === 1 ? "entry" : "entries"}</p>
              </article>
            ))}</div> : <Empty title="Between challenges">New briefs open every Monday.</Empty>}
            {later.length > 0 && <Past title="Scheduled" list={later} suffix={sample.suffix} />}
            {past.length > 0 && <Past title="Finished" list={past} suffix={sample.suffix} />}
          </>
        );
      }}</Load></div>
      <Modal title="Set a challenge" open={open} onClose={() => setOpen(false)}><ChallengeForm /></Modal>
    </>
  );
}
const Past = ({ title, list, suffix }: { title: string; list: ChallengeCard[]; suffix: string }) => (
  <section className="mt-16"><h2 className="mb-4 text-5xl">{title}</h2><ul>{list.map((c) => (
    <li key={c.id} className="relative grid gap-x-8 gap-y-2 border-t border-line py-5 hover:bg-panel md:grid-cols-12 md:items-baseline"><h3 className="text-3xl md:col-span-5"><Link to={`/challenges/${c.id}${suffix}`} className="after:absolute after:inset-0">{c.title}</Link></h3><span className="label text-grey md:col-span-2">{c.kind === "CODING" ? "Coding" : "Design"}, {c.entries} {c.entries === 1 ? "entry" : "entries"}</span><span className="md:col-span-5">{c.phase === "upcoming" ? `Opens ${new Date(c.startsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : c.winners.length ? c.winners.map((w) => `${PLACE[w.place]}: ${w.user.name}`).join(", ") : <span className="text-grey">{c.entries ? "Winners not picked yet" : "No entries"}</span>}</span></li>
  ))}</ul></section>
);
function ChallengeForm() {
  const go = useNavigate();
  const [reqs, setReqs] = useState("");
  const f = useForm(challengeSchema, { kind: "CODING", title: "", brief: "", requirements: [], startsAt: "", endsAt: "" }, async (v) => { go(`/challenges/${(await api.post<{ id: string }>("/challenges", v)).id}`); });
  const v = f.values;
  return (
    <form {...f.form} className="grid gap-5">
      <Field label="Type"><Select value={v.kind} onChange={(e) => f.set("kind", e.target.value as "CODING")}><option value="CODING">Coding</option><option value="DESIGN">Design</option></Select></Field>
      <Field label="Title" error={f.error("title")}><Input value={v.title} onChange={(e) => f.set("title", e.target.value)} /></Field>
      <Field label="Brief" error={f.error("brief")}><Area value={v.brief} onChange={(e) => f.set("brief", e.target.value)} /></Field>
      <Field label="Requirements" hint="One per line." error={f.error("requirements")}><Area value={reqs} onChange={(e) => { setReqs(e.target.value); f.set("requirements", e.target.value.split("\n").map((x) => x.trim()).filter(Boolean)); }} /></Field>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Opens" error={f.error("startsAt")}><Input type="date" value={v.startsAt} onChange={(e) => f.set("startsAt", e.target.value)} /></Field><Field label="Last day" error={f.error("endsAt")}><Input type="date" value={v.endsAt} onChange={(e) => f.set("endsAt", e.target.value)} /></Field></div>
      <FormError error={f.problem} /><Button type="submit" primary busy={f.busy} className="justify-self-start">Publish challenge</Button>
    </form>
  );
}

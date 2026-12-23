import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { entrySchema } from "../../../shared/schemas";
import { ConfirmButton, UploadButton } from "../components/dialogs";
import { useSample } from "../components/sample";
import { left, PLACE } from "../components/time";
import { Area, Block, Button, ButtonLink, date, Empty, Field, FormError, Input, Load, Modal, Out, Person, SampleTag, Select, VerifiedTag } from "../components/ui";
import { api, query } from "../lib/api";
import { useAction, useApi, useForm, useMe, useTitle, useToast } from "../lib/hooks";
import type { ChallengeDetail, Entry } from "../lib/types";
import NotFound from "./NotFound";

export default function ChallengePage() {
  const { id = "" } = useParams();
  const sample = useSample();
  const q = useApi<ChallengeDetail>(`/challenges/${id}${query({ sample: sample.on && 1 })}`);
  useTitle(q.data?.title ?? "Challenge");
  if (q.error && "status" in q.error && q.error.status === 404) return <NotFound what="This challenge does not exist or has not opened yet." />;
  return q.data ? <Page key={q.data.id} c={q.data} /> : <div className="wrap py-16"><Load q={q}>{() => null}</Load></div>;
}

function Page({ c }: { c: ChallengeDetail }) {
  const me = useMe();
  const go = useNavigate();
  const { run, busy } = useAction();
  const [open, setOpen] = useState(false);
  const mine = c.entries.find((e) => e.mine);
  const staff = !!me && me.role !== "STUDENT";
  const [places, setPlaces] = useState<Record<string, number>>(() => Object.fromEntries(c.entries.filter((e) => e.placement).map((e) => [e.id, e.placement!])));
  const judging = staff && c.phase === "closed" && !c.sample && c.entries.length > 0;
  const enter = c.phase !== "open" ? null : !me ? <ButtonLink primary to={`/login?next=/challenges/${c.id}`}>Log in to enter</ButtonLink> : me.role === "STUDENT" && <div className="flex flex-wrap gap-3"><Button primary onClick={() => setOpen(true)}>{mine ? "Edit your entry" : "Enter this challenge"}</Button>{mine && <ConfirmButton label="Withdraw" title="Withdraw entry" done="Entry withdrawn." onConfirm={() => api.del(`/challenges/${c.id}/entry`)}>Your entry and its 15 points are removed. You can enter again until the challenge ends.</ConfirmButton>}</div>;
  const saveWinners = () => run(() => api.put(`/challenges/${c.id}/winners`, { winners: Object.entries(places).filter(([, p]) => p).map(([entryId, place]) => ({ entryId, place })) }), "Winners saved and points updated.");
  return (
    <div className="wrap pt-10 md:pt-16">
      <header className="grid gap-8 pb-12 lg:grid-cols-12">
        <div className="lg:col-span-7"><p className="label mb-3 text-xl text-red">{c.kind === "CODING" ? "Coding" : "Design"}, {c.phase === "open" ? left(c.endsAt) : c.phase === "upcoming" ? `opens ${date(c.startsAt)}` : `ended ${date(c.endsAt)}`}</p><h1 className="text-[clamp(3.6rem,11vw,9rem)]">{c.title}</h1><p className="mt-5 max-w-[60ch] whitespace-pre-line text-xl">{c.brief}</p>{c.setBy && <p className="mt-3 text-grey">Set by {c.setBy}</p>}<div className="mt-7">{enter}</div></div>
        <div className="self-end border-l-4 border-red bg-panel p-6 lg:col-span-5"><h2 className="mb-3 text-3xl">Requirements</h2><ol className="list-decimal space-y-2 pl-5">{c.requirements.map((r) => <li key={r}>{r}</li>)}</ol></div>
      </header>
      <Block title="Entries" action={judging && <Button primary busy={busy} onClick={saveWinners}>Save winners</Button>}>
        {judging && <p className="mb-5 text-grey">Give up to three places. Saving replaces earlier choices.</p>}
        {c.entries.length ? <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{c.entries.map((e) => (
          <li key={e.id} className={`flex flex-col bg-panel ${e.placement === 1 ? "border-t-4 border-red md:col-span-2" : e.placement ? "border-t-4 border-bone" : ""}`}>
            {e.image && <img src={e.image} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />}
            <div className="flex flex-1 flex-col p-5">{e.placement && <p className="head mb-2 text-3xl text-red">{PLACE[e.placement]} place</p>}<h3 className="text-4xl">{e.title}</h3>{e.notes && <p className="mt-2 whitespace-pre-line">{e.notes}</p>}
              <p className="mt-3 flex flex-wrap gap-x-4">{c.sample ? <SampleTag /> : <Out href={e.url}>Open entry</Out>}{e.mine && <span className="label text-red">Your entry</span>}</p>{e.picked && <p className="mt-2"><VerifiedTag v={e.picked} verb="Picked" /></p>}
              <div className="mt-auto pt-5"><Person of={e.user} />{judging && <div className="mt-4"><Field label={`Place for ${e.title}`}><Select value={places[e.id] ?? 0} onChange={(x) => { const p = Number(x.target.value); setPlaces((old) => ({ ...Object.fromEntries(Object.entries(old).filter(([, v]) => v !== p)), [e.id]: p })); }}><option value={0}>No place</option>{[1, 2, 3].map((n) => <option key={n} value={n}>{PLACE[n]}</option>)}</Select></Field></div>}</div>
            </div>
          </li>
        ))}</ul> : <Empty title="No entries yet">{c.phase === "open" ? "The first entry appears here as soon as it is sent." : "Nobody entered this one."}</Empty>}
      </Block>
      {me?.role === "ADMIN" && !c.sample && <ConfirmButton label="Delete challenge" title="Delete challenge" done="Challenge deleted." onConfirm={async () => { await api.del(`/challenges/${c.id}`); go("/challenges"); }}>All entries and the points they earned are removed.</ConfirmButton>}
      <Modal title={mine ? "Edit your entry" : "Enter"} open={open} onClose={() => setOpen(false)}><EntryForm id={c.id} entry={mine} onClose={() => setOpen(false)} /></Modal>
    </div>
  );
}
function EntryForm({ id, entry, onClose }: { id: string; entry?: Entry; onClose: () => void }) {
  const toast = useToast();
  const demo = useMe()?.isDemo;
  const [image, setImage] = useState(entry?.image ?? null);
  const f = useForm(entrySchema, { title: entry?.title ?? "", url: entry?.url ?? "", notes: entry?.notes ?? "", imageId: entry?.imageId ?? null }, async (v) => { await api.put(`/challenges/${id}/entry`, v); toast("Your entry is in."); onClose(); });
  return (
    <form {...f.form} className="grid gap-5">
      <Field label="Title" error={f.error("title")}><Input value={f.values.title} onChange={(e) => f.set("title", e.target.value)} /></Field>
      <Field label="Link to your work" hint="A repository, live page or prototype that anyone can open." error={f.error("url")}><Input type="url" value={f.values.url} onChange={(e) => f.set("url", e.target.value)} /></Field>
      <Field label="Notes (optional)" error={f.error("notes")}><Area value={f.values.notes} onChange={(e) => f.set("notes", e.target.value)} /></Field>
      <div className="grid gap-2"><p className="label text-lg">Image (optional)</p>{image && <img src={image} alt="" className="max-h-52 bg-panel object-contain" />}<UploadButton label={image ? "Replace image" : "Choose image"} disabled={demo} onDone={(u) => { setImage(u.url); f.set("imageId", u.id); }} />{demo && <p className="text-grey">Uploads are switched off in the demo account.</p>}</div>
      <FormError error={f.problem} /><Button type="submit" primary busy={f.busy} className="justify-self-start">{entry ? "Save entry" : "Send entry"}</Button>
    </form>
  );
}

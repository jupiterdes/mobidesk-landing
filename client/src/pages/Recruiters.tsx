import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { Tier } from "../../../shared/ranks";
import { contactSchema } from "../../../shared/schemas";
import { Emblem } from "../components/art";
import { useSample } from "../components/sample";
import { Area, Avatar, Button, Empty, Field, FormError, Input, Load, Modal, PageHead, Pager, Select, VerifiedTag } from "../components/ui";
import { api, query } from "../lib/api";
import { useApi, useForm, useMe, useTitle } from "../lib/hooks";
import type { Card, Filters, Verified } from "../lib/types";

interface Row extends Card { tier: Tier; score: number; skills: string[]; projects: { id: string; title: string; summary: string; verified: Verified }[]; achievements: { id: string; title: string; issuer: string; verified: Verified }[] }
export default function Recruiters() {
  useTitle("Recruiter view");
  const sample = useSample();
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const [track, setTrack] = useState("developers");
  const [skill, setSkill] = useState("");
  const [page, setPage] = useState(1);
  const s = sample.on && 1;
  const filters = useApi<Filters>(`/filters${query({ track, sample: s })}`);
  const q = useApi<{ total: number; size: number; people: Row[] }>(`/recruiters${query({ track, skill, page, sample: s })}`);
  const to = params.get("contact");
  const setTo = (u: string | null) => setParams((p) => { const n = new URLSearchParams(p); if (u) n.set("contact", u); else n.delete("contact"); return n; });
  return (
    <>
      <PageHead title="Recruiter view" aside={sample.toggle}>Students who asked to be found, with only the work a mentor has verified. No account needed.</PageHead>
      <div className="wrap">{sample.note}
        <div className="mb-8 grid max-w-2xl gap-3 sm:grid-cols-2"><Field label="Track"><Select value={track} onChange={(e) => { setTrack(e.target.value); setSkill(""); setPage(1); }}><option value="developers">Developers</option><option value="designers">Designers</option></Select></Field><Field label="Skill"><Select value={skill} onChange={(e) => { setSkill(e.target.value); setPage(1); }}><option value="">All skills</option>{filters.data?.skills.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</Select></Field></div>
        <Load q={q}>{(d) => d.people.length ? <><ul>{d.people.map((p) => (
          <li key={p.username} className="grid gap-x-10 gap-y-5 border-t border-line py-8 lg:grid-cols-12">
            <div className="lg:col-span-4"><div className="flex gap-4"><Avatar of={p} size={72} /><div className="min-w-0"><h2 className="text-xl"><Link to={`/u/${p.username}`} className="hover:underline">{p.name}</Link></h2><p className="text-dust">{[p.college, p.batch && `Batch ${p.batch}`].filter(Boolean).join(", ")}</p></div></div><p className="label mt-4 flex items-center gap-2 text-base"><Emblem tier={p.tier} size={32} />{p.tier.name}, {p.score} points</p>{p.skills.length > 0 && <p className="label mt-2 text-dust">{p.skills.join(" / ")}</p>}
              {p.isSample ? <p className="mt-4 text-dust">Sample profile, so there is nobody to contact.</p> : me?.isDemo ? null : <Button small primary className="mt-4" aria-label={`Contact ${p.name}`} onClick={() => setTo(p.username)}>Contact</Button>}</div>
            <ul className="grid gap-5 lg:col-span-8">{p.projects.map((x) => <li key={x.id}><Link to={`/p/${x.id}`} className="head text-lg hover:underline">{x.title}</Link><p>{x.summary}</p><VerifiedTag v={x.verified} /></li>)}{p.achievements.map((x) => <li key={x.id}><p className="label text-lg">{x.title}, {x.issuer}</p><VerifiedTag v={x.verified} /></li>)}</ul>
          </li>
        ))}</ul><Pager page={page} size={d.size} total={d.total} onPage={setPage} /></> : <Empty title="Nobody listed yet" action={skill ? <Button onClick={() => setSkill("")}>Clear skill</Button> : undefined}>Students appear here when they have verified work and switch on recruiter contact in their settings.</Empty>}</Load>
      </div>
      <Modal title="Send a message" open={!!to && !me?.isDemo} onClose={() => setTo(null)}>{to && <ContactForm username={to} />}</Modal>
    </>
  );
}
function ContactForm({ username }: { username: string }) {
  const [sent, setSent] = useState(false);
  const f = useForm(contactSchema, { name: "", company: "", email: "", message: "" }, async (v) => { await api.post(`/recruiters/${username}/contact`, v); setSent(true); });
  if (sent) return <p className="text-lg">Almost done. Open the link we sent to <strong className="break-all">{f.values.email}</strong>. Your message is delivered after that.</p>;
  return (
    <form {...f.form} className="grid gap-5"><p className="text-dust">Goes to @{username} once you confirm your email address.</p>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Your name" error={f.error("name")}><Input autoComplete="name" value={f.values.name} onChange={(e) => f.set("name", e.target.value)} /></Field><Field label="Company" error={f.error("company")}><Input autoComplete="organization" value={f.values.company} onChange={(e) => f.set("company", e.target.value)} /></Field></div>
      <Field label="Work email" hint="The student sees it and can reply." error={f.error("email")}><Input type="email" autoComplete="email" value={f.values.email} onChange={(e) => f.set("email", e.target.value)} /></Field>
      <Field label="Message" error={f.error("message")}><Area rows={6} value={f.values.message} onChange={(e) => f.set("message", e.target.value)} /></Field>
      <FormError error={f.problem} /><Button type="submit" primary busy={f.busy} className="justify-self-start">Send message</Button>
    </form>
  );
}

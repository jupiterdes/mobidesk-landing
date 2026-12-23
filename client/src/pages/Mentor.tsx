import { useState } from "react";
import { Link } from "react-router";
import { reviewDecisionSchema } from "../../../shared/schemas";
import { ConfirmButton } from "../components/dialogs";
import { Area, Block, Button, date, Empty, Field, FormError, Input, Load, PageHead, Person, Out } from "../components/ui";
import { api } from "../lib/api";
import { useApi, useForm, useMe, useTitle, useToast } from "../lib/hooks";
import type { Card } from "../lib/types";

interface Review {
  id: string; kind: "PROJECT" | "ACHIEVEMENT" | "PORTFOLIO"; status: "PENDING" | "APPROVED" | "REJECTED"; note: string; score: number | null; feedback: string; createdAt: string; decidedAt: string | null; reviewer: string | null; user: Card; title: string; portfolioUrl: string | null; revocable: boolean;
  project: { id: string; summary: string; role: string; liveUrl: string | null; repoUrl: string | null; prototypeUrl: string | null } | null;
  achievement: { issuer: string; date: string; evidenceUrl: string | null; description: string } | null;
}
const KIND = { PROJECT: "Project", ACHIEVEMENT: "Achievement", PORTFOLIO: "Portfolio" };
export default function Mentor() {
  useTitle("Mentor review");
  const q = useApi<{ pending: Review[]; decided: Review[] }>("/mentor/queue");
  return (
    <>
      <PageHead title="Mentor review">Open the evidence before you decide. Your name and the date appear next to everything you verify.</PageHead>
      <div className="wrap"><Load q={q}>{(d) => (
        <>
          <Block title={`Waiting (${d.pending.length})`}>{d.pending.length ? <ul>{d.pending.map((r) => <Item key={r.id} r={r} />)}</ul> : <Empty title="Queue is empty">New requests appear here, oldest first.</Empty>}</Block>
          {d.decided.length > 0 && <Block title="Recent decisions"><ul>{d.decided.map((r) => <li key={r.id} className="grid gap-3 border-t border-line py-4 first:border-0 md:grid-cols-[1fr_auto] md:items-center"><div><p><span className="label break-all text-xl">{r.title}</span> <span className={`label ${r.status === "APPROVED" ? "text-teal" : "text-red"}`}>{r.status === "APPROVED" ? `Approved${r.score === null ? "" : `, ${r.score}/100`}` : "Changes asked or revoked"}</span></p><p className="text-grey">{r.user.name}, decided by {r.reviewer ?? "a former mentor"}, {r.decidedAt && date(r.decidedAt)}</p></div>{r.revocable && <ConfirmButton label="Revoke" title="Revoke verification" done="Verification revoked." onConfirm={() => api.post(`/mentor/reviews/${r.id}/revoke`)}>The verified mark and its points are removed. The student can ask for a new review.</ConfirmButton>}</li>)}</ul></Block>}
        </>
      )}</Load></div>
    </>
  );
}
function Item({ r }: { r: Review }) {
  const me = useMe()!;
  const own = r.user.username === me.username;
  const links = r.project ? [[r.project.liveUrl, "Live demo"], [r.project.prototypeUrl, "Prototype"], [r.project.repoUrl, "Repository"]] as const : r.achievement ? [[r.achievement.evidenceUrl, "Evidence"]] as const : [[r.portfolioUrl, "Portfolio"]] as const;
  return (
    <li className="grid gap-x-10 gap-y-5 border-t border-line py-7 first:border-0 lg:grid-cols-2">
      <div className="min-w-0"><p className="label text-red">{KIND[r.kind]}, sent {date(r.createdAt)}</p><h3 className="my-2 text-4xl">{r.project ? <Link to={`/p/${r.project.id}`} className="hover:underline">{r.title}</Link> : r.title}</h3>
        {r.project && <p>{r.project.summary} <span className="text-grey">Role: {r.project.role}.</span></p>}{r.achievement && <p>{r.achievement.issuer}, {date(r.achievement.date)}. {r.achievement.description}</p>}
        <p className="my-3 flex flex-wrap gap-x-5">{links.map(([u, t]) => u && <Out key={t} href={u}>{t}</Out>)}</p>{r.note && <p className="mb-4 border-l-4 border-line pl-4">{r.note}</p>}<Person of={r.user} /></div>
      {own ? <p className="text-grey">This is your own work, so another mentor has to review it.</p> : <Decide r={r} />}
    </li>
  );
}
function Decide({ r }: { r: Review }) {
  const toast = useToast();
  const [no, setNo] = useState(false);
  const f = useForm(reviewDecisionSchema, { approve: true, score: null, feedback: "" }, async (v) => { await api.post(`/mentor/reviews/${r.id}`, v); toast(v.approve ? "Verified." : "Sent back with your feedback."); });
  return (
    <form {...f.form} className="grid content-start gap-4">
      <fieldset className="flex flex-wrap gap-x-8"><legend className="sr-only">Decision</legend>{([[true, "Verify"], [false, "Ask for changes"]] as const).map(([v, t]) => <label key={t} className="label flex min-h-11 items-center gap-2 text-lg"><input type="radio" name={`d${r.id}`} className="size-5" checked={no !== v} onChange={() => { setNo(!v); f.set("approve", v); }} />{t}</label>)}</fieldset>
      {r.kind === "PORTFOLIO" && <Field label="Score out of 100" hint="Multiplied by 1.5 for the student's rank. Needed to verify." error={f.error("score")}><Input type="number" min={0} max={100} value={f.values.score ?? ""} onChange={(e) => f.set("score", e.target.value === "" ? null : e.target.valueAsNumber)} /></Field>}
      <Field label="Feedback" hint="The student reads this." error={f.error("feedback")}><Area value={f.values.feedback} onChange={(e) => f.set("feedback", e.target.value)} /></Field>
      <FormError error={f.problem} /><Button type="submit" primary busy={f.busy} className="justify-self-start">{no ? "Send back" : "Verify"}</Button>
    </form>
  );
}

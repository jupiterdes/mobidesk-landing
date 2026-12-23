import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { teamSchema } from "../../../shared/schemas";
import { useSample } from "../components/sample";
import { Slots } from "../components/slots";
import { Area, Button, ButtonLink, Empty, Field, FormError, Input, Load, Modal, PageHead, Pager } from "../components/ui";
import { api, query } from "../lib/api";
import { useApi, useForm, useMe, useTitle } from "../lib/hooks";
import type { Team } from "../lib/types";

export default function Teams() {
  useTitle("Team finder");
  const me = useMe();
  const sample = useSample();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const list = useApi<{ total: number; size: number; teams: Team[] }>(`/teams${query({ q, page, sample: sample.on && 1 })}`);
  const start = !me ? <ButtonLink to="/login?next=/teams" primary>Log in to start a team</ButtonLink> : me.role === "STUDENT" && <Button primary onClick={() => setOpen(true)}>Start a team</Button>;
  return (
    <>
      <PageHead title="Team finder" aside={<>{start}{sample.toggle}</>}>Teams with an open role. Pick the role you want and send a short message.</PageHead>
      <div className="wrap">
        {sample.note}
        <form role="search" className="mb-8 flex max-w-xl gap-3" onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(text.trim()); }}><Input aria-label="Search by role or skill" placeholder="Role or skill" value={text} onChange={(e) => setText(e.target.value)} /><Button type="submit">Search</Button></form>
        <Load q={list}>{(d) => d.teams.length ? (
          <><ul>{d.teams.map((t) => (
            <li key={t.id} className="grid gap-x-10 gap-y-5 border-t border-line py-8 lg:grid-cols-12">
              <div className="lg:col-span-4"><h2 className="text-5xl"><Link to={`/teams/${t.id}${sample.suffix}`} className="hover:underline">{t.name}</Link></h2><p className="label mt-1 text-lg text-red">{t.slots.filter((s) => !s.user).length} open of {t.slots.length}</p><p className="mt-3">{t.pitch}</p>{t.goal && <p className="mt-2 text-grey">Goal: {t.goal}</p>}</div>
              <div className="lg:col-span-8"><Slots team={t} /></div>
            </li>
          ))}</ul><Pager page={page} size={d.size} total={d.total} onPage={setPage} /></>
        ) : q ? <Empty title="No matching roles" action={<Button onClick={() => { setQ(""); setText(""); }}>Clear search</Button>}>Nobody is looking for "{q}" right now.</Empty> : <Empty title="No open teams" action={start || undefined}>Start one, list the roles you need and others can apply.</Empty>}</Load>
      </div>
      <Modal title="Start a team" open={open} onClose={() => setOpen(false)}><TeamForm /></Modal>
    </>
  );
}

function TeamForm() {
  const go = useNavigate();
  const f = useForm(teamSchema, { name: "", pitch: "", goal: "", myRole: "", slots: [{ role: "", skill: "" }] }, async (v) => { go(`/teams/${(await api.post<{ id: string }>("/teams", v)).id}`); });
  const v = f.values;
  const slot = (i: number, k: "role" | "skill", x: string) => f.set("slots", v.slots.map((s, n) => (n === i ? { ...s, [k]: x } : s)));
  return (
    <form {...f.form} className="grid gap-5">
      <Field label="Team name" error={f.error("name")}><Input value={v.name} onChange={(e) => f.set("name", e.target.value)} /></Field>
      <Field label="What are you building?" error={f.error("pitch")}><Area value={v.pitch} onChange={(e) => f.set("pitch", e.target.value)} /></Field>
      <Field label="Goal (optional)" hint="For example a hackathon, a course or a launch date." error={f.error("goal")}><Input value={v.goal} onChange={(e) => f.set("goal", e.target.value)} /></Field>
      <Field label="Your role" error={f.error("myRole")}><Input value={v.myRole} onChange={(e) => f.set("myRole", e.target.value)} /></Field>
      <fieldset className="grid gap-4"><legend className="label mb-2 text-xl">Open roles</legend>
        {v.slots.map((s, i) => <div key={i} className="grid gap-3 border-l-4 border-line pl-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start"><Field label={`Role ${i + 1}`} error={f.error(`slots.${i}.role`)}><Input value={s.role} onChange={(e) => slot(i, "role", e.target.value)} /></Field><Field label="Skill (optional)" error={f.error(`slots.${i}.skill`)}><Input value={s.skill} onChange={(e) => slot(i, "skill", e.target.value)} /></Field>{v.slots.length > 1 && <Button small className="justify-self-start sm:mt-8" aria-label={`Remove role ${i + 1}`} onClick={() => f.set("slots", v.slots.filter((_, n) => n !== i))}>Remove</Button>}</div>)}
        {v.slots.length < 7 && <Button small className="justify-self-start" onClick={() => f.set("slots", [...v.slots, { role: "", skill: "" }])}>Add a role</Button>}
      </fieldset>
      <FormError error={f.problem} /><Button type="submit" primary busy={f.busy} className="justify-self-start">Create team</Button>
    </form>
  );
}

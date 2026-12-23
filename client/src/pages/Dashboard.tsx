import { ArrowDown, ArrowUp } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { AchievementDialog, ConfirmButton } from "../components/dialogs";
import { IconButton } from "../components/icon";
import { Emblem, Progress } from "../components/art";
import { Area, Block, Button, ButtonLink, date, Empty, Field, FormError, Input, Load, Modal, PageHead, Person, SampleTag, VerifiedTag } from "../components/ui";
import { PLATFORM_MAX } from "../../../shared/platforms";
import { reviewRequestSchema } from "../../../shared/schemas";
import { api, download } from "../lib/api";
import { useAction, useApi, useForm, useHash, useMe, useTitle } from "../lib/hooks";
import type { Achievement, Dashboard as D } from "../lib/types";

export default function Dashboard() {
  useTitle("Dashboard");
  const q = useApi<D>("/me/dashboard");
  const me = useMe()!;
  const resume = useAction();
  useHash(!!q.data);
  if (me.role !== "STUDENT") return <><PageHead title="Dashboard">You are signed in as {me.role === "ADMIN" ? "an administrator" : "a mentor"}, so you review work instead of ranking.</PageHead><div className="wrap flex flex-wrap gap-3"><ButtonLink to="/mentor" primary>Open the review queue</ButtonLink>{me.role === "ADMIN" && <ButtonLink to="/admin">Open admin</ButtonLink>}</div></>;
  return (
    <>
      <PageHead title="Dashboard" aside={<><ButtonLink to="/projects/new" primary>Add a project</ButtonLink><Button busy={resume.busy} onClick={() => resume.run(() => download("/resume.pdf", `${me.username}-resume.pdf`))}>Export resume</Button></>} />
      <div className="wrap"><Load q={q} rows={8}>{(d) => <Body d={d} />}</Load></div>
    </>
  );
}

const Row = ({ children, actions }: { children: ReactNode; actions: ReactNode }) => <li className="grid gap-3 border-t border-line py-4 first:border-0 md:grid-cols-[1fr_auto] md:items-center"><div className="min-w-0">{children}</div><div className="flex flex-wrap gap-2">{actions}</div></li>;

function Body({ d }: { d: D }) {
  const me = useMe()!;
  const { run, busy } = useAction();
  const [editing, setEditing] = useState<Achievement | null>(null);
  const [adding, setAdding] = useState(false);
  const [folio, setFolio] = useState(false);
  const st = d.standing;
  const answer = (path: string, done: string) => run(() => api.post(path), done);
  const inbox = d.teamInvites.length + d.projectInvites.length + d.applications.length;
  const pins = d.projects.filter((p) => p.pin !== null && p.isOwner).sort((a, b) => a.pin! - b.pin!);
  const setPins = (ids: string[], done: string) => run(() => api.put("/projects/pins", { ids }), done);
  const move = (i: number, by: number) => { const ids = pins.map((p) => p.id); [ids[i], ids[i + by]] = [ids[i + by]!, ids[i]!]; void setPins(ids, "Order saved."); };
  const drafts = d.reviews.filter((r) => r.kind === "PORTFOLIO");
  return (
    <>
      <div className="grid gap-x-14 gap-y-10 pb-12 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-wrap items-center gap-6 self-start rounded-lg bg-panel p-6">
          <Emblem tier={st.tier} size={112} />
          <div className="min-w-52 flex-1">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="head text-2xl">{st.tier.name}</span><span><span className="num text-2xl text-sun">{st.score.toLocaleString("en-IN")}</span> points</span></p>
            <div className="mt-4"><Progress score={st.score} /></div>
            <p className="mt-3">{st.rank ? `#${st.rank.position} of ${st.rank.total} ${me.track === "DEVELOPER" ? "developers" : "designers"}` : st.score ? "You are not listed on the main leaderboard" : "Score a point to join the leaderboard"}, {st.season}{me.isSample && <SampleTag className="ml-3" />}</p>
            <p className="mt-3 flex flex-wrap gap-x-6"><Link to="/accounts" className="link">Your accounts</Link><Link to="/rank" className="link">Explain my rank</Link></p>
          </div>
        </div>
        <div><h2 className="mb-2 text-xl">Next steps</h2><ul className="divide-y divide-line">{d.nextSteps.map((n) => <li key={n.text}><Link to={n.href} className="group flex min-h-14 items-center justify-between gap-4 py-3"><span className="group-hover:underline">{n.text}</span><span className="num shrink-0 text-sun">{n.points ? `+${n.points}` : `up to ${n.href === "/accounts" ? PLATFORM_MAX : n.remaining}`}</span></Link></li>)}</ul></div>
      </div>

      {inbox > 0 && (
        <Block title="Waiting for you"><ul>
          {d.teamInvites.map((t) => <Row key={t.id} actions={<><Button small primary busy={busy} onClick={() => answer(`/teams/requests/${t.id}/accept`, `You joined ${t.team}.`)}>Join</Button><Button small busy={busy} onClick={() => answer(`/teams/requests/${t.id}/decline`, "Invite declined.")}>Decline</Button></>}><p><Link to={`/teams/${t.teamId}`} className="label text-lg hover:underline">{t.team}</Link> wants you as {t.role}</p><p className="text-dust">{t.from.name}{t.message && `: ${t.message}`}</p></Row>)}
          {d.projectInvites.map((t) => <Row key={t.projectId} actions={<><Button small primary busy={busy} onClick={() => answer(`/projects/${t.projectId}/accept`, `You are credited on ${t.title}.`)}>Accept credit</Button><Button small busy={busy} onClick={() => run(() => api.del(`/projects/${t.projectId}/members/${me.username}`), "Credit declined.")}>Decline</Button></>}><p><Link to={`/p/${t.projectId}`} className="label text-lg hover:underline">{t.title}</Link> credits you as {t.role}</p><p className="text-dust">{t.from.name}</p></Row>)}
          {d.applications.map((t) => <Row key={t.id} actions={<><Button small primary busy={busy} onClick={() => answer(`/teams/requests/${t.id}/accept`, `${t.from.name} joined ${t.team}.`)}>Accept</Button><Button small busy={busy} onClick={() => answer(`/teams/requests/${t.id}/decline`, "Application declined.")}>Decline</Button></>}><Person of={t.from} sub={`Applied to ${t.team} as ${t.role}`} />{t.message && <p className="mt-2 text-dust">{t.message}</p>}</Row>)}
        </ul></Block>
      )}

      {d.contacts.length > 0 && <Block title="Recruiter messages"><ul className="grid gap-4">{d.contacts.map((c) => <li key={c.id} className="rounded-lg bg-panel p-5"><p className="label text-lg">{c.name}, {c.company}</p><p className="my-2 whitespace-pre-line">{c.message}</p><div className="flex flex-wrap items-center gap-4"><a href={`mailto:${c.email}`} className="link">{c.email}</a><span className="text-dust">{date(c.createdAt)}</span><Button small busy={busy} onClick={() => run(() => api.del(`/me/contacts/${c.id}`), "Message removed.")}>Remove</Button></div></li>)}</ul></Block>}

      <Block id="projects" title="Projects">
        {d.projects.length ? <ul>{d.projects.map((p) => (
          <Row key={p.id} actions={p.isOwner ? <>
            {p.status === "DRAFT" && <Button small primary busy={busy} onClick={() => answer(`/projects/${p.id}/publish`, "Published.")}>Publish</Button>}
            {p.status === "PUBLISHED" && !p.verified && <Button small busy={busy} disabled={p.pending} onClick={() => run(() => api.post("/me/reviews", { kind: "PROJECT", id: p.id, note: "" }), "Sent to the mentors.")}>{p.pending ? "Waiting for a mentor" : "Request verification"}</Button>}
            {p.status === "PUBLISHED" && <Button small busy={busy} disabled={p.pin === null && pins.length >= 3} onClick={() => setPins(p.pin === null ? [...pins.map((x) => x.id), p.id] : pins.filter((x) => x.id !== p.id).map((x) => x.id), p.pin === null ? "Pinned to your highlights." : "Unpinned.")}>{p.pin === null ? "Pin" : "Unpin"}</Button>}
            <ButtonLink small to={`/p/${p.id}/edit`}>Edit</ButtonLink>
          </> : <Button small busy={busy} onClick={() => run(() => api.del(`/projects/${p.id}/members/${me.username}`), "You left the project.")}>Leave</Button>}>
            <Link to={`/p/${p.id}`} className="head text-lg hover:underline">{p.title}</Link><p>{p.status === "DRAFT" ? <span className="label text-sun">Draft</span> : <VerifiedTag v={p.verified} />}{!p.isOwner && <span className="label ml-3 text-dust">With {p.owner.name}</span>}</p>
          </Row>
        ))}</ul> : <Empty title="No projects yet" action={<ButtonLink to="/projects/new">Add a project</ButtonLink>}>Start with something finished, however small. A published project earns 10 points and a mentor's approval adds 60.</Empty>}
        {pins.length > 1 && <div className="mt-6"><h3 className="mb-2 text-lg">Highlight order</h3><ol>{pins.map((p, i) => <li key={p.id} className="flex items-center gap-3 border-t border-line py-1"><span className="head w-8 text-lg">{i + 1}</span><span className="label flex-1 text-base">{p.title}</span><IconButton label={`Move ${p.title} up`} disabled={busy || i === 0} onClick={() => move(i, -1)}><ArrowUp aria-hidden /></IconButton><IconButton label={`Move ${p.title} down`} disabled={busy || i === pins.length - 1} onClick={() => move(i, 1)}><ArrowDown aria-hidden /></IconButton></li>)}</ol></div>}
      </Block>

      <Block id="achievements" title="Achievements" action={<Button small onClick={() => { setEditing(null); setAdding(true); }}>Add achievement</Button>}>
        {d.achievements.length ? <ul>{d.achievements.map((a) => (
          <Row key={a.id} actions={<>{!a.verified && <Button small busy={busy} disabled={a.pending || !a.evidenceUrl} onClick={() => run(() => api.post("/me/reviews", { kind: "ACHIEVEMENT", id: a.id, note: "" }), "Sent to the mentors.")}>{a.pending ? "Waiting for a mentor" : a.evidenceUrl ? "Request verification" : "Needs evidence link"}</Button>}<Button small onClick={() => { setEditing(a); setAdding(true); }}>Edit</Button><ConfirmButton label="Delete" title="Delete achievement" done="Achievement deleted." onConfirm={() => api.del(`/me/achievements/${a.id}`)}>This also removes any points it earned.</ConfirmButton></>}>
            <p className="label text-lg">{a.title}</p><p className="text-dust">{a.issuer}, {date(a.date)}</p><VerifiedTag v={a.verified} />
          </Row>
        ))}</ul> : <Empty title="No achievements yet">Add a result, award or publication. It stays marked as self-reported until a mentor checks the evidence.</Empty>}
      </Block>

      <Block id="reviews" title="Mentor reviews" action={me.track === "DESIGNER" && <Button small disabled={drafts.some((r) => r.status === "PENDING")} onClick={() => setFolio(true)}>Submit portfolio</Button>}>
        {d.reviews.length ? <ul>{d.reviews.map((r) => <li key={r.id} className="border-t border-line py-4 first:border-0"><p className="flex flex-wrap items-baseline gap-x-4"><span className="label break-all text-lg">{r.title}</span><span className={`label ${r.status === "APPROVED" ? "text-aurora" : r.status === "REJECTED" ? "text-sun" : "text-dust"}`}>{r.status === "PENDING" ? "Waiting" : r.status === "APPROVED" ? `Approved${r.score === null ? "" : `, ${r.score}/100`}` : "Changes needed"}</span></p>{r.feedback && <p className="mt-1 max-w-[70ch]">{r.feedback}</p>}<p className="text-dust">{r.decidedAt ? `${r.reviewer ?? "A former mentor"}, ${date(r.decidedAt)}` : `Sent ${date(r.createdAt)}`}</p></li>)}</ul> : <Empty title="No reviews yet">{me.track === "DESIGNER" ? "Submit your portfolio link and a mentor will score it and write feedback." : "Request verification on a published project and a mentor will look at it."}</Empty>}
      </Block>

      <Block title="Teams" action={<ButtonLink small to="/teams">Find a team</ButtonLink>}>
        {d.teams.length ? <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{d.teams.map((t) => <li key={t.id}><Link to={`/teams/${t.id}`} className="block rounded-lg bg-panel p-4 hover:bg-line"><span className="head block text-lg">{t.name}</span><span className="label text-dust">{t.filled} of {t.size} roles filled{t.isOwner && ", yours"}</span></Link></li>)}</ul> : <Empty title="No team yet">Browse open roles or start a team of your own.</Empty>}
      </Block>
      <AchievementDialog item={editing} open={adding} onClose={() => setAdding(false)} />
      <Modal title="Submit portfolio" open={folio} onClose={() => setFolio(false)}><PortfolioForm onClose={() => setFolio(false)} /></Modal>
    </>
  );
}

function PortfolioForm({ onClose }: { onClose: () => void }) {
  const f = useForm(reviewRequestSchema, { kind: "PORTFOLIO", url: "", note: "" }, async (v) => { await api.post("/me/reviews", v); onClose(); });
  const v = f.values as { url: string; note?: string };
  const set = f.set as (k: string, v: string) => void;
  return (
    <form {...f.form} className="grid gap-5">
      <Field label="Portfolio link" hint="It must open without a login." error={f.error("url")}><Input type="url" value={v.url} onChange={(e) => set("url", e.target.value)} /></Field>
      <Field label="What should the mentor look at? (optional)" error={f.error("note")}><Area value={v.note ?? ""} onChange={(e) => set("note", e.target.value)} /></Field>
      <FormError error={f.problem} /><Button type="submit" primary busy={f.busy} className="justify-self-start">Submit for review</Button>
    </form>
  );
}

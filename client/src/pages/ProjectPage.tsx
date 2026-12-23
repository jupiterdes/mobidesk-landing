import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ConfirmButton, MemberForm } from "../components/dialogs";
import { BeforeAfter } from "../components/project";
import { Block, Button, ButtonLink, date, Load, Person, SampleTag, VerifiedTag } from "../components/ui";
import { api } from "../lib/api";
import { useAction, useApi, useConfig, useMe, useTitle } from "../lib/hooks";
import type { Project } from "../lib/types";
import NotFound from "./NotFound";

const Prose = ({ title, text }: { title: string; text: string }) => text ? <section className="border-t border-line py-7"><h2 className="mb-3 text-4xl">{title}</h2><p className="max-w-[68ch] whitespace-pre-line text-lg">{text}</p></section> : null;

export default function ProjectPage() {
  const { id = "" } = useParams();
  const q = useApi<Project>(`/projects/${id}`);
  useTitle(q.data?.title ?? "Project");
  if (q.error && "status" in q.error && q.error.status === 404) return <NotFound what="This project does not exist, or it is not public." />;
  if (!q.data) return <div className="wrap py-16"><Load q={q}>{() => null}</Load></div>;
  const p = q.data;
  const links = [[p.liveUrl, "Live demo"], [p.prototypeUrl, "Prototype"], [p.repoUrl, "Source code"]] as const;
  return (
    <article className="wrap pt-10 md:pt-14">
      <header className="grid gap-8 pb-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <h1 className="text-[clamp(3.6rem,11vw,9rem)]">{p.title}</h1>
          <p className="mt-4 max-w-[56ch] text-xl">{p.summary}</p>
          <div className="mt-6 flex flex-wrap gap-3">{p.owner.isSample ? <p className="border-l-4 border-line pl-4 text-grey">Links are left out of sample projects. This one would show: {links.filter(([href]) => href).map(([, t]) => t).join(", ")}.</p> : links.map(([href, t]) => href && <a key={t} href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className="btn">{t}<span className="sr-only"> (opens a new tab)</span></a>)}</div>
        </div>
        <dl className="grid content-start gap-4 self-end border-l border-line pl-5 lg:col-span-4">
          <div><dt className="sr-only">Status</dt><dd className="flex flex-wrap items-center gap-3 text-lg"><VerifiedTag v={p.verified} />{p.owner.isSample && <SampleTag />}</dd></div>
          <div><dt className="label text-grey">Role of {p.owner.name}</dt><dd className="label text-xl">{p.role}</dd></div>
          {p.stack.length > 0 && <div><dt className="label text-grey">{p.kind === "DEVELOPER" ? "Stack" : "Tools"}</dt><dd className="label text-xl">{p.stack.join(" / ")}</dd></div>}
          {p.publishedAt && <div><dt className="label text-grey">Published</dt><dd className="label text-xl">{date(p.publishedAt)}</dd></div>}
        </dl>
      </header>
      {p.isOwner && <Owner p={p} />}
      {p.hidden && <p className="mb-6 border-l-4 border-red bg-panel px-4 py-3">An administrator has hidden this project from public view.</p>}
      {p.cover && !(p.before && p.after) && <img src={p.cover} alt={`${p.title} cover`} className="mb-10 max-h-[70vh] w-full bg-panel object-contain" />}
      <div className="grid gap-x-12 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <Prose title="The problem" text={p.problem} />
          <Prose title={p.kind === "DESIGNER" ? "The process" : "How it was built"} text={p.process} />
          <Prose title="About" text={p.description} />
          {p.before && p.after && <section className="border-t border-line py-7"><h2 className="mb-4 text-4xl">Before and after</h2><BeforeAfter before={p.before} after={p.after} title={p.title} /></section>}
          <Prose title="The outcome" text={p.outcome} />
          {p.images.length > 0 && <section className="border-t border-line py-7"><h2 className="mb-4 text-4xl">Gallery</h2><ul className="grid gap-6">{p.images.map((i) => <li key={i.uploadId}><figure><a href={i.url} target="_blank" rel="noreferrer" className="block"><img src={i.url} alt={i.alt} width={i.width} height={i.height} loading="lazy" className="h-auto w-full bg-panel" /></a><figcaption className="mt-2 text-grey">{i.alt}</figcaption></figure></li>)}</ul></section>}
        </div>
        <aside className="border-t border-line py-7 lg:col-span-4">
          <h2 className="mb-4 text-4xl">Team</h2>
          <ul className="grid gap-4">{p.members.map((m) => <li key={m.username}><Person of={m} sub={`${m.role}${m.status === "INVITED" ? ", invited" : ""}`} /></li>)}</ul>
        </aside>
      </div>
    </article>
  );
}

function Owner({ p }: { p: Project }) {
  const { run, busy } = useAction();
  const go = useNavigate();
  const [open, setOpen] = useState(p.status === "DRAFT");
  const ai = useConfig()?.features.ai;
  const me = useMe();
  const post = (path: string, done: string) => () => run(() => api.post(`/projects/${p.id}${path}`), done);
  const others = p.members.filter((m) => !m.isOwner);
  return (
    <details className="group mb-10 border border-line bg-panel" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="label flex min-h-12 items-center px-5 text-lg">Manage this project{p.status === "DRAFT" && <span className="ml-3 text-red">Draft, only you and invited teammates see it</span>}</summary>
      <div className="px-5 pb-6">
        <div className="flex flex-wrap gap-3">
          <ButtonLink small to={`/p/${p.id}/edit`}>Edit</ButtonLink>
          {p.status === "DRAFT" ? <Button small primary busy={busy} onClick={post("/publish", "Published.")}>Publish</Button> : <Button small busy={busy} onClick={post("/unpublish", "Back to draft.")}>Unpublish</Button>}
          {p.status === "PUBLISHED" && !p.verified && <Button small busy={busy} disabled={p.pending} onClick={() => run(() => api.post("/me/reviews", { kind: "PROJECT", id: p.id, note: "" }), "Sent to the mentors.")}>{p.pending ? "Waiting for a mentor" : "Request verification"}</Button>}
          <ConfirmButton label="Delete project" title="Delete project" done="Project deleted." onConfirm={async () => { await api.del(`/projects/${p.id}`); go("/dashboard"); }}>This removes the project, its points and any endorsements given through it. It cannot be undone.</ConfirmButton>
        </div>
        <Block title="Teammates"><p className="mb-4 max-w-[60ch] text-grey">People who accept are credited here, earn the project's points and can endorse your skills.</p>
          {others.length > 0 && <ul className="mb-6 grid gap-3">{others.map((m) => <li key={m.username} className="flex flex-wrap items-center justify-between gap-3"><Person of={m} sub={`${m.role}${m.status === "INVITED" ? ", invited" : ""}`} /><Button small busy={busy} aria-label={`Remove ${m.name}`} onClick={() => run(() => api.del(`/projects/${p.id}/members/${m.username}`), `${m.name} removed.`)}>Remove</Button></li>)}</ul>}
          <MemberForm projectId={p.id} />
        </Block>
        <section className="border-t border-line pt-6" aria-label="AI feedback">
          <h2 className="mb-2 text-4xl">AI feedback</h2>
          <p className="mb-4 max-w-[60ch] text-grey">Written by an AI model from the text on this page. It can be wrong, only you can see it, and it never affects your rank. The text of this project is sent to the AI provider.</p>
          {p.feedback && (
            <div className="mb-5 border-l-4 border-grey bg-navy p-5">
              <p className="label mb-3 text-grey">{me?.isDemo ? p.feedback.model : `AI-generated by ${p.feedback.model}, ${date(p.feedback.createdAt)}`}</p>
              <h3 className="text-2xl">What works</h3><ul className="mb-4 list-disc pl-5">{p.feedback.content.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
              <h3 className="text-2xl">What to improve</h3><ul className="mb-4 list-disc pl-5">{p.feedback.content.improvements.map((s) => <li key={s}>{s}</li>)}</ul>
              <h3 className="text-2xl">Next step</h3><p>{p.feedback.content.nextStep}</p>
            </div>
          )}
          {me?.isDemo ? <p className="text-grey">The demo account shows an example only.</p> : ai ? <Button small busy={busy} onClick={post("/feedback", "Feedback is ready.")}>{p.feedback ? "Ask again" : "Ask for feedback"}</Button> : <p>AI feedback is not set up on this server.</p>}
        </section>
      </div>
    </details>
  );
}

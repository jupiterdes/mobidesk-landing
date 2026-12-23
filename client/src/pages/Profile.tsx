import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { SECTION_NAMES, type SectionId } from "../../../shared/schemas";
import { Banner, Bar, Emblem, Progress } from "../components/art";
import { ProjectCard } from "../components/project";
import { Avatar, Button, ButtonAnchor, ButtonLink, date, Empty, Load, Modal, Out, SampleTag, VerifiedTag } from "../components/ui";
import { api } from "../lib/api";
import { useAction, useApi, useMe, useTitle, useToast } from "../lib/hooks";
import type { Achievement, Profile as P } from "../lib/types";
import NotFound from "./NotFound";

export default function Profile() {
  const { username = "" } = useParams();
  const q = useApi<P>(`/u/${username}`);
  useTitle(q.data?.user.name ?? "Profile");
  if (q.error && "status" in q.error && q.error.status === 404) return <NotFound what="This profile does not exist, or its owner keeps it private." />;
  return q.data ? <Page p={q.data} /> : <div className="wrap py-16"><Load q={q} rows={6}>{() => null}</Load></div>;
}

function Page({ p }: { p: P }) {
  const { user, standing: st, viewer } = p;
  const [share, setShare] = useState(false);
  const facts = [user.track === "DEVELOPER" ? "Developer" : "Designer", user.college, user.batch && `Batch ${user.batch}`, user.course].filter(Boolean);
  const visible = p.sections.filter((s) => viewer.isOwner ? s.visible : hasContent(p, s.id));
  return (
    <>
      <div className="relative h-40 overflow-hidden border-b-4 border-red sm:h-60 lg:h-72"><Banner id={user.banner} className="size-full" /></div>
      <div className="wrap grid gap-x-10 gap-y-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="relative -mt-16 inline-block bg-navy p-1.5 sm:-mt-20"><Avatar of={user} size={128} /></div>
          <h1 className="mt-6 text-[clamp(3.6rem,10vw,8rem)]">{user.name}</h1>
          {user.headline && <p className="mt-3 text-xl">{user.headline}</p>}
          <p className="label mt-2 text-lg text-grey">{facts.join(" / ")}{user.isSample && <SampleTag className="ml-3" />}</p>
          {user.bio && <p className="mt-5 max-w-[62ch]">{user.bio}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            {viewer.isOwner && <ButtonLink to="/settings">Edit profile</ButtonLink>}
            <Button primary={viewer.isOwner} onClick={() => setShare(true)}>Share</Button>
            {user.openToRecruiters && !viewer.isOwner && !user.isSample && <ButtonLink to={`/recruiters?contact=${user.username}`}>Contact</ButtonLink>}
          </div>
          {user.visibility === "PRIVATE" && <p className="mt-5 border-l-4 border-red bg-panel px-4 py-3">Only you can see this page. Change that in <Link to="/settings#privacy" className="link">privacy settings</Link>.</p>}
        </div>
        <aside className="lg:col-span-4 lg:mt-8" aria-label="Rank">
          <div className="brackets bg-panel p-6">
            <div className="flex items-center gap-5"><Emblem tier={st.tier} size={84} /><div className="min-w-0"><p className="head whitespace-nowrap text-[2.7rem]">{st.tier.name}</p><p className="label mt-1 text-xl text-red">{st.score} points</p></div></div>
            <div className="mt-6"><Progress score={st.score} /></div>
            <div className="mt-5 flex items-end justify-between gap-4 border-t border-line pt-4"><span className="label text-grey">{st.season}</span>{st.rank ? <Link to={`/leaderboard/${user.track === "DEVELOPER" ? "developers" : "designers"}${user.isSample ? "?sample=1" : ""}`} className="label text-lg hover:underline"><span className="head mr-1.5 text-5xl">#{st.rank.position}</span>of {st.rank.total}</Link> : <span className="label">Not on the leaderboard</span>}</div>
            {viewer.isOwner && <Link to="/rank" className="link label mt-4 inline-block">Explain my rank</Link>}
          </div>
        </aside>
      </div>
      <div className="wrap mt-14">
        {visible.map((s) => <Section key={s.id} title={SECTION_NAMES[s.id]}><Content id={s.id} p={p} /></Section>)}
        {!visible.length && <Empty title="Nothing public yet">{user.name} has not published any work here.</Empty>}
      </div>
      <Share p={p} open={share} onClose={() => setShare(false)} />
    </>
  );
}
const hasContent = (p: P, id: SectionId) => p[id].length > 0;
const Section = ({ title, children }: { title: string; children: ReactNode }) => <section aria-label={title} className="grid gap-5 border-t border-line py-10 lg:grid-cols-12 lg:gap-10"><h2 className="text-5xl lg:col-span-3">{title}</h2><div className="min-w-0 lg:col-span-9">{children}</div></section>;

function Content({ id, p }: { id: SectionId; p: P }) {
  if (!hasContent(p, id)) return <Missing id={id} />;
  switch (id) {
    case "highlights": return <div className="grid gap-4 md:grid-cols-2">{p.highlights.map((x, i) => <div key={x.id} className={`grid ${i === 0 ? "md:col-span-2" : ""}`}><ProjectCard p={x} lead={i === 0} /></div>)}</div>;
    case "projects": return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{p.projects.map((x) => <ProjectCard key={x.id} p={x} />)}</div>;
    case "skills": return <Skills p={p} />;
    case "achievements": return <Achievements list={p.achievements} sample={p.user.isSample} />;
    case "seasons": return <ul>{p.seasons.map((s) => <li key={s.name} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line py-3"><Emblem tier={s.tier} size={48} /><span className="head translate-y-1 text-3xl">{s.name}</span><span className="label text-grey">{s.tier.name}, {s.score} points</span><span className="label ml-auto text-lg">{s.rank ? `#${s.rank} of ${s.total}` : "Unranked"}</span></li>)}</ul>;
    case "accounts": return <ul className="grid gap-3 sm:grid-cols-2">{p.accounts.map((a) => <li key={a.provider} className="border-l-4 border-teal bg-panel p-4"><p className="head text-3xl">{a.provider === "GITHUB" ? "GitHub" : "Codeforces"}</p><p>{a.url ? <Out href={a.url}>{a.handle}</Out> : <>{a.handle} <SampleTag className="ml-1" /></>}</p><p className="label mt-2 text-grey">{a.provider === "GITHUB" ? `${a.repos ?? 0} public repositories` : `Rating ${a.rating}, highest ${a.maxRating}`}. Ownership proved {date(a.connectedAt)}.</p></li>)}</ul>;
  }
}
const MISSING: Record<SectionId, [string, string, string]> = {
  highlights: ["Pin up to three published projects so they come first.", "/dashboard", "Choose highlights"],
  skills: ["Add the skills you want to be known for.", "/settings", "Add skills"],
  achievements: ["Add awards, results or publications, then ask a mentor to verify them.", "/dashboard#achievements", "Add an achievement"],
  projects: ["Published work appears here.", "/projects/new", "Add a project"],
  seasons: ["When the semester ends, your final rank is kept here.", "/rank", "Explain my rank"],
  accounts: ["Prove that a GitHub or Codeforces account is yours to earn points from it.", "/settings#accounts", "Connect an account"],
};
/** Only the owner sees this. Visitors never get empty sections. */
const Missing = ({ id }: { id: SectionId }) => <Empty title="Only you see this" action={<ButtonLink to={MISSING[id][1]} small>{MISSING[id][2]}</ButtonLink>}>{MISSING[id][0]}</Empty>;

function Skills({ p }: { p: P }) {
  const { run, busy } = useAction();
  return (
    <>
      <p className="mb-5 text-grey">Levels are set by {p.viewer.isOwner ? "you" : p.user.name}, out of 100. Endorsements come from teammates on a shared project{p.viewer.canEndorse ? `, and you share ${p.viewer.sharedProject}` : ""}.</p>
      <ul className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        {p.skills.map((s, i) => {
          const mine = s.endorsements.some((e) => e.mine);
          return (
            <li key={s.id}>
              <div className="mb-1 flex items-end justify-between"><span className="label text-xl">{s.name}</span><span className="head text-3xl">{s.level}</span></div>
              <Bar value={s.level} label={`${s.name} level`} tone={i < 3 ? "red" : "bone"} />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[0.9375rem]">
                {s.endorsements.length ? <details><summary className="label text-teal">{s.endorsements.length} {s.endorsements.length === 1 ? "endorsement" : "endorsements"}</summary><ul className="mt-1 text-grey">{s.endorsements.map((e, n) => <li key={n}>{e.username ? <Link to={`/u/${e.username}`} className="text-bone hover:underline">{e.by}</Link> : e.by}, on {e.project}</li>)}</ul></details> : <span className="text-grey">No endorsements yet</span>}
                {p.viewer.canEndorse && <Button small busy={busy} aria-label={`${mine ? "Withdraw endorsement for" : "Endorse"} ${s.name}`} onClick={() => run(() => mine ? api.del(`/u/${p.user.username}/endorse/${s.id}`) : api.post(`/u/${p.user.username}/endorse`, { skillId: s.id }), mine ? "Endorsement withdrawn." : `You endorsed ${s.name}.`)}>{mine ? "Withdraw" : "Endorse"}</Button>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Achievements({ list, sample }: { list: Achievement[]; sample: boolean }) {
  const group = (title: string, items: Achievement[]) => items.length > 0 && (
    <div><h3 className="mb-2 text-3xl">{title}</h3><ul>{items.map((a) => <li key={a.id} className="border-t border-line py-4"><p className="label text-xl">{a.title}</p><p className="text-grey">{a.issuer}, {date(a.date)}</p>{a.description && <p className="mt-1">{a.description}</p>}<p className="mt-1 flex flex-wrap items-center gap-x-5"><VerifiedTag v={a.verified} />{sample ? <SampleTag /> : a.evidenceUrl && <Out href={a.evidenceUrl}>Evidence</Out>}</p></li>)}</ul></div>
  );
  return <div className="grid gap-8 md:grid-cols-2">{group("Verified", list.filter((a) => a.verified))}{group("Self-reported", list.filter((a) => !a.verified))}</div>;
}

function Share({ p, open, onClose }: { p: P; open: boolean; onClose: () => void }) {
  const [shape, setShape] = useState<"landscape" | "portrait">("landscape");
  const toast = useToast();
  const isOwner = useMe()?.username === p.user.username;
  const name = p.user.username;
  const link = `${location.origin}/u/${name}`;
  const badge = `[![Rankerrrz rank](${location.origin}/api/badge/${name}.svg)](${link})`;
  const copy = (text: string, what: string) => navigator.clipboard.writeText(text).then(() => toast(`${what} copied.`), () => toast("Your browser blocked copying. Select the text instead.", false));
  return (
    <Modal title="Share" open={open} onClose={onClose}>
      <div role="group" aria-label="Card shape" className="mb-3 flex gap-2">{(["landscape", "portrait"] as const).map((s) => <button key={s} type="button" aria-pressed={shape === s} onClick={() => setShape(s)} className="label min-h-11 border-b-4 border-line px-3 capitalize hover:border-grey aria-pressed:border-red">{s}</button>)}</div>
      <div className="grid place-items-center bg-panel p-3"><img key={shape} src={`/api/u/${name}/card.png?shape=${shape}`} width={shape === "landscape" ? 1200 : 900} height={shape === "landscape" ? 675 : 1200} alt={`Player card for ${p.user.name}: ${p.standing.tier.name}, ${p.standing.score} points`} className="max-h-[50vh] w-auto" /></div>
      <ButtonAnchor primary className="mt-4" href={`/api/u/${name}/card.png?shape=${shape}&download=1`} download>Download card (PNG)</ButtonAnchor>
      <div className="mt-8 grid gap-6 border-t border-line pt-6 sm:grid-cols-[132px_1fr]">
        <a href={`/api/u/${name}/qr.svg?download=1`} download className="block"><img src={`/api/u/${name}/qr.svg`} width={132} height={132} alt="QR code for this profile" /><span className="link mt-1.5 inline-block">Download</span></a>
        <div className="min-w-0"><p className="label mb-1.5 text-lg">Profile link</p><p className="mb-3 break-all bg-panel p-3">{link}</p><Button small onClick={() => copy(link, "Link")}>Copy link</Button></div>
      </div>
      {isOwner && p.user.visibility === "PUBLIC" && <div className="mt-8 border-t border-line pt-6"><p className="label mb-2 text-lg">Badge for your GitHub README</p><img src={`/api/badge/${name}.svg`} height={36} alt="Your rank badge" className="mb-3" /><code className="mb-3 block break-all bg-panel p-3 text-sm">{badge}</code><Button small onClick={() => copy(badge, "Badge code")}>Copy Markdown</Button></div>}
    </Modal>
  );
}

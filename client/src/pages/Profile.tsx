import { useState } from "react";
import { Link, useParams } from "react-router";
import { SECTION_NAMES, type SectionId } from "../../../shared/schemas";
import { Banner, Bar, Emblem, OrbitMap, Progress } from "../components/art";
import { AccountList, BadgeGrid } from "../components/platforms";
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
  const facts = [user.college, user.course, user.batch && `Batch ${user.batch}`].filter(Boolean);
  const visible = p.sections.filter((s) => viewer.isOwner ? s.visible && !(s.id === "projects" && p.projects.length > 0 && !others(p).length) : hasContent(p, s.id));
  const board = `/leaderboard/${user.track === "DEVELOPER" ? "developers" : "designers"}${user.isSample ? "?sample=1" : ""}`;
  return (
    <>
      <div className="h-36 overflow-hidden sm:h-52"><Banner id={user.banner} className="size-full" /></div>
      <div className="wrap grid gap-x-14 gap-y-12 lg:grid-cols-[18.5rem_minmax(0,1fr)]">
        <aside aria-label="About" className="lg:sticky lg:top-20 lg:self-start">
          <div className="relative -mt-14 w-fit rounded-full bg-void p-1.5"><Avatar of={user} size={112} /></div>
          <h1 className="mt-4 text-2xl">{user.name}</h1>
          <p className="mt-1.5">{user.headline || (user.track === "DEVELOPER" ? "Developer" : "Designer")}{user.isSample && <SampleTag className="ml-2" />}</p>
          {facts.length > 0 && <p className="mt-1 text-sm text-dust">{facts.join(", ")}</p>}
          <div className="mt-6 flex items-center gap-4"><Emblem tier={st.tier} size={76} /><div><p className="head text-lg">{st.tier.name}</p><p><span className="num text-xl text-sun">{st.score.toLocaleString("en-IN")}</span> points</p></div></div>
          <div className="mt-4"><Progress score={st.score} /></div>
          <p className="mt-3">{st.rank ? <Link to={board} className="link"><span className="num">#{st.rank.position}</span> of {st.rank.total}, {st.season}</Link> : <span className="text-dust">Not on the leaderboard</span>}{viewer.isOwner && <Link to="/rank" className="link ml-5">Explain my rank</Link>}</p>
          {user.bio && <p className="mt-6 max-w-[62ch] text-dust">{user.bio}</p>}
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button small primary={viewer.isOwner} onClick={() => setShare(true)}>Share</Button>
            {viewer.isOwner && <ButtonLink small to="/settings">Edit profile</ButtonLink>}
            {user.openToRecruiters && !viewer.isOwner && !user.isSample && <ButtonLink small to={`/recruiters?contact=${user.username}`}>Contact</ButtonLink>}
          </div>
          {user.visibility === "PRIVATE" && <p className="mt-5 rounded-md bg-panel px-4 py-3">Only you can see this page. Change that in <Link to="/settings#privacy" className="link">privacy settings</Link>.</p>}
          {p.accounts.length > 2 && <OrbitMap items={p.accounts.filter((a) => a.current).map((a) => ({ id: a.provider, points: a.points }))} centre={user.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")} className="mt-8 hidden w-full lg:block" />}
        </aside>
        <div className="grid min-w-0 content-start gap-14 lg:pt-10">
          {visible.map((s) => <section key={s.id} aria-label={SECTION_NAMES[s.id]} className="min-w-0"><h2 className="mb-5 text-xl">{SECTION_NAMES[s.id]}</h2><Content id={s.id} p={p} /></section>)}
          {!visible.length && <Empty title="Nothing public yet">{user.name} has not published any work here.</Empty>}
        </div>
      </div>
      <Share p={p} open={share} onClose={() => setShare(false)} />
    </>
  );
}
/** Pinned work is already shown under highlights. */
const others = (p: P) => p.projects.filter((x) => !p.highlights.some((h) => h.id === x.id));
const hasContent = (p: P, id: SectionId) => id === "badges" ? p.badges.some((b) => b.level > 0) || (p.viewer.isOwner && p.badges.length > 0) : id === "projects" ? others(p).length > 0 : p[id].length > 0;

function Content({ id, p }: { id: SectionId; p: P }) {
  if (!hasContent(p, id)) return <Missing id={id} />;
  switch (id) {
    case "highlights": return <div className="grid gap-4 md:grid-cols-2">{p.highlights.map((x, i) => <div key={x.id} className={`grid ${i === 0 ? "md:col-span-2" : ""}`}><ProjectCard p={x} lead={i === 0} /></div>)}</div>;
    case "projects": return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{others(p).map((x) => <ProjectCard key={x.id} p={x} />)}</div>;
    case "skills": return <Skills p={p} />;
    case "achievements": return <Achievements list={p.achievements} sample={p.user.isSample} />;
    case "seasons": return <ul>{p.seasons.map((s) => <li key={s.name} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line py-3"><Emblem tier={s.tier} size={48} /><span className="head text-lg">{s.name}</span><span className="label text-dust">{s.tier.name}, {s.score} points</span><span className="label ml-auto text-base">{s.rank ? `#${s.rank} of ${s.total}` : "Unranked"}</span></li>)}</ul>;
    case "accounts": return <AccountList list={p.accounts} />;
    case "badges": return <BadgeGrid list={p.badges} owner={p.viewer.isOwner} />;
  }
}
const MISSING: Record<SectionId, [string, string, string]> = {
  highlights: ["Pin up to three published projects so they come first.", "/dashboard", "Choose highlights"],
  skills: ["Add the skills you want to be known for.", "/settings", "Add skills"],
  achievements: ["Add awards, results or publications, then ask a mentor to verify them.", "/dashboard#achievements", "Add an achievement"],
  projects: ["Published work appears here.", "/projects/new", "Add a project"],
  seasons: ["When the semester ends, your final rank is kept here.", "/rank", "Explain my rank"],
  accounts: ["Connect Codeforces, LeetCode, GitHub and more to show every rank here.", "/accounts", "Connect an account"],
  badges: ["Badges appear as you connect accounts and publish work.", "/accounts", "Connect an account"],
};
/** Only the owner sees this. Visitors never get empty sections. */
const Missing = ({ id }: { id: SectionId }) => <Empty title="Only you see this" action={<ButtonLink to={MISSING[id][1]} small>{MISSING[id][2]}</ButtonLink>}>{MISSING[id][0]}</Empty>;

function Skills({ p }: { p: P }) {
  const { run, busy } = useAction();
  return (
    <>
      <p className="mb-5 text-dust">Levels are set by {p.viewer.isOwner ? "you" : p.user.name}, out of 100. Endorsements come from teammates on a shared project{p.viewer.canEndorse ? `, and you share ${p.viewer.sharedProject}` : ""}.</p>
      <ul className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        {p.skills.map((s) => {
          const mine = s.endorsements.some((e) => e.mine);
          return (
            <li key={s.id}>
              <div className="mb-1 flex items-end justify-between"><span className="label text-lg">{s.name}</span><span className="head text-lg">{s.level}</span></div>
              <Bar value={s.level} label={`${s.name} level`} tone="ice" />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[0.9375rem]">
                {s.endorsements.length ? <details><summary className="label text-aurora">{s.endorsements.length} {s.endorsements.length === 1 ? "endorsement" : "endorsements"}</summary><ul className="mt-1 text-dust">{s.endorsements.map((e, n) => <li key={n}>{e.username ? <Link to={`/u/${e.username}`} className="text-star hover:underline">{e.by}</Link> : e.by}, on {e.project}</li>)}</ul></details> : <span className="text-dust">No endorsements yet</span>}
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
    <div><h3 className="mb-2 text-lg">{title}</h3><ul>{items.map((a) => <li key={a.id} className="border-t border-line py-4"><p className="label text-lg">{a.title}</p><p className="text-dust">{a.issuer}, {date(a.date)}</p>{a.description && <p className="mt-1">{a.description}</p>}<p className="mt-1 flex flex-wrap items-center gap-x-5"><VerifiedTag v={a.verified} />{!sample && a.evidenceUrl && <Out href={a.evidenceUrl}>Evidence</Out>}</p></li>)}</ul></div>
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
      <div role="group" aria-label="Card shape" className="mb-3 flex gap-2">{(["landscape", "portrait"] as const).map((s) => <button key={s} type="button" aria-pressed={shape === s} onClick={() => setShape(s)} className="tab capitalize">{s}</button>)}</div>
      <div className="grid place-items-center bg-panel p-3"><img key={shape} src={`/api/u/${name}/card.png?shape=${shape}`} width={shape === "landscape" ? 1200 : 900} height={shape === "landscape" ? 675 : 1200} alt={`Player card for ${p.user.name}: ${p.standing.tier.name}, ${p.standing.score} points`} className="max-h-[50vh] w-auto" /></div>
      <ButtonAnchor primary className="mt-4" href={`/api/u/${name}/card.png?shape=${shape}&download=1`} download>Download card (PNG)</ButtonAnchor>
      <div className="mt-8 grid gap-6 border-t border-line pt-6 sm:grid-cols-[132px_1fr]">
        <a href={`/api/u/${name}/qr.svg?download=1`} download className="block"><img src={`/api/u/${name}/qr.svg`} width={132} height={132} alt="QR code for this profile" /><span className="link mt-1.5 inline-block">Download</span></a>
        <div className="min-w-0"><p className="label mb-1.5 text-base">Profile link</p><p className="mb-3 break-all bg-panel p-3">{link}</p><Button small onClick={() => copy(link, "Link")}>Copy link</Button></div>
      </div>
      {isOwner && p.user.visibility === "PUBLIC" && <div className="mt-8 border-t border-line pt-6"><p className="label mb-2 text-base">Badge for your GitHub README</p><img src={`/api/badge/${name}.svg`} height={36} alt="Your rank badge" className="mb-3" /><code className="mb-3 block break-all bg-panel p-3 text-sm">{badge}</code><Button small onClick={() => copy(badge, "Badge code")}>Copy Markdown</Button></div>}
    </Modal>
  );
}

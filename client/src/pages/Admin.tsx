import { useState } from "react";
import { Link } from "react-router";
import { Block, Button, date, Empty, Input, Load, PageHead, Pager, Select } from "../components/ui";
import { api, query } from "../lib/api";
import { useAction, useApi, useTitle } from "../lib/hooks";
import type { Me } from "../lib/types";

interface User { id: string; name: string; username: string | null; email: string; role: Me["role"]; suspended: boolean; verified: boolean; createdAt: string; isYou: boolean }
interface Listed { id: string; title: string; owner: string | null; hidden: boolean; verified: boolean; publishedAt: string | null }
const LABELS = { students: "Students", mentors: "Mentors", projects: "Projects", teams: "Teams", pending: "Reviews waiting", suspended: "Suspended" } as const;
export default function Admin() {
  useTitle("Admin");
  const { run, busy } = useAction();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pq, setPq] = useState("");
  const overview = useApi<Record<keyof typeof LABELS, number>>("/admin/overview");
  const users = useApi<{ total: number; size: number; users: User[] }>(`/admin/users${query({ q, page })}`);
  const projects = useApi<Listed[]>(`/admin/projects${query({ q: pq })}`);
  const log = useApi<{ id: string; actor: string; action: string; detail: string; at: string }[]>("/admin/audit");
  return (
    <>
      <PageHead title="Admin">Sample accounts are left out of every number and list here.</PageHead>
      <div className="wrap">
        <Load q={overview} rows={1}>{(o) => <dl className="mb-10 grid grid-cols-2 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">{(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => <div key={k} className="flex flex-col-reverse justify-end border-l border-line pl-4"><dt className="label text-dust">{LABELS[k]}</dt><dd className="head text-3xl">{o[k]}</dd></div>)}</dl>}</Load>
        <Block title="People"><Input type="search" aria-label="Search people" placeholder="Name, username or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="mb-4 max-w-md" />
          <Load q={users}>{(d) => d.users.length ? <><ul>{d.users.map((u) => <li key={u.id} className="grid gap-3 border-t border-line py-3 md:grid-cols-[1fr_auto] md:items-center"><div className="min-w-0"><p className="label text-base">{u.username ? <Link to={`/u/${u.username}`} className="hover:underline">{u.name}</Link> : u.name}{u.suspended && <span className="ml-2 text-sun">Suspended</span>}{!u.verified && <span className="ml-2 text-dust">Email not confirmed</span>}</p><p className="break-all text-dust">{u.email}, joined {date(u.createdAt)}</p></div>{u.isYou ? <span className="label text-dust">You</span> : <div className="flex items-center gap-2"><div className="w-36"><Select aria-label={`Role of ${u.name}`} disabled={busy} value={u.role} onChange={(e) => run(() => api.patch(`/admin/users/${u.id}`, { role: e.target.value }), `${u.name} is now ${e.target.value.toLowerCase()}.`)}><option value="STUDENT">Student</option><option value="MENTOR">Mentor</option><option value="ADMIN">Admin</option></Select></div><Button small busy={busy} aria-label={`${u.suspended ? "Restore" : "Suspend"} ${u.name}`} onClick={() => run(() => api.patch(`/admin/users/${u.id}`, { suspended: !u.suspended }), u.suspended ? "Account restored." : "Account suspended and logged out.")}>{u.suspended ? "Restore" : "Suspend"}</Button></div>}</li>)}</ul><Pager page={page} size={d.size} total={d.total} onPage={setPage} /></> : <Empty title="Nobody matches" />}</Load>
        </Block>
        <Block title="Published projects"><Input type="search" aria-label="Search projects" placeholder="Project title" value={pq} onChange={(e) => setPq(e.target.value)} className="mb-4 max-w-md" />
          <Load q={projects}>{(d) => d.length ? <ul>{d.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3"><p><Link to={`/p/${p.id}`} className="label text-base hover:underline">{p.title}</Link> <span className="text-dust">by {p.owner}{p.hidden && ", hidden"}</span></p><Button small busy={busy} aria-label={`${p.hidden ? "Show" : "Hide"} ${p.title}`} onClick={() => run(() => api.post(`/admin/projects/${p.id}/${p.hidden ? "show" : "hide"}`), p.hidden ? "Project is public again." : "Project hidden and its points removed.")}>{p.hidden ? "Show" : "Hide"}</Button></li>)}</ul> : <Empty title="No projects">Published projects are listed here.</Empty>}</Load>
        </Block>
        <Block title="Activity log"><Load q={log}>{(d) => d.length ? <ul>{d.map((a) => <li key={a.id} className="grid gap-x-6 border-t border-line py-2 md:grid-cols-[8rem_12rem_1fr]"><span className="text-dust">{date(a.at)}</span><span className="label">{a.action}</span><span className="break-words">{a.actor}{a.detail && `: ${a.detail}`}</span></li>)}</ul> : <Empty title="No activity">Reviews, role changes and moderation are recorded here.</Empty>}</Load></Block>
      </div>
    </>
  );
}

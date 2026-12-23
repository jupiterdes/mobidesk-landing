import { ArrowDown, ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { BANNERS } from "../../../shared/banners";
import { BOARDS, changeEmailSchema, changePasswordSchema, codeforcesSchema, deleteAccountSchema, privacySchema, profileSchema, SECTION_NAMES } from "../../../shared/schemas";
import { Banner } from "../components/art";
import { ConfirmButton, UploadButton } from "../components/dialogs";
import { IconButton } from "../components/icon";
import { CollegeInput, SkillEditor } from "../components/skills";
import { Area, Avatar, Block, Button, date, Field, FormError, Input, Load, Modal, Out, PageHead, Select, Toggle } from "../components/ui";
import { api, type Session } from "../lib/api";
import { useAction, useApi, useConfig, useForm, useHash, useSignIn, useTitle, useToast } from "../lib/hooks";
import type { Settings as S } from "../lib/types";

export default function Settings() {
  useTitle("Settings");
  const q = useApi<S>("/me/settings");
  useHash(!!q.data);
  return (
    <>
      <PageHead title="Settings" />
      <div className="wrap grid gap-10 lg:grid-cols-12">
        <nav aria-label="Settings sections" className="label flex flex-wrap gap-x-6 text-lg lg:sticky lg:top-24 lg:col-span-2 lg:flex-col lg:self-start">{["Profile", "Privacy", "Accounts", "Security"].map((t) => <a key={t} href={`#${t.toLowerCase()}`} className="flex min-h-11 items-center hover:underline">{t}</a>)}</nav>
        <div className="max-w-[820px] lg:col-span-10"><Load q={q} rows={8}>{(s) => <><ProfileForm s={s} /><Privacy s={s} /><Accounts s={s} /><Security s={s} /></>}</Load></div>
      </div>
    </>
  );
}

const useRefreshSession = () => { const signIn = useSignIn(); return async () => signIn(await api.get<Session>("/auth/me")); };
const Save = ({ f }: { f: { busy: boolean; saved: boolean; problem: Parameters<typeof FormError>[0]["error"] } }) => <><FormError error={f.problem} /><div className="flex items-center gap-4"><Button type="submit" primary busy={f.busy}>Save changes</Button>{!f.saved && <span className="label text-grey">Not saved yet</span>}</div></>;

function ProfileForm({ s }: { s: S }) {
  const toast = useToast();
  const refresh = useRefreshSession();
  const [avatar, setAvatar] = useState(s.avatar);
  const f = useForm(profileSchema, { name: s.name, username: s.username, headline: s.headline, bio: s.bio, track: s.track, college: s.college, batch: s.batch ?? undefined, course: s.course, banner: s.banner, avatarId: s.avatarId, skills: s.skills }, async (v) => { await api.patch("/me/profile", v); await refresh(); toast("Profile saved."); });
  const v = f.values;
  return (
    <Block id="profile" title="Profile">
      <form {...f.form} className="grid gap-6">
        <div className="flex flex-wrap items-center gap-4"><Avatar of={{ name: v.name ?? s.name, avatar }} size={80} /><UploadButton avatar label="Upload photo" disabled={s.isDemo} onDone={(u) => { setAvatar(u.url); f.set("avatarId", u.id); }} />{avatar && <Button small onClick={() => { setAvatar(null); f.set("avatarId", null); }}>Remove photo</Button>}{s.isDemo && <span className="text-grey">Uploads, name and username are fixed in the demo account.</span>}</div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" error={f.error("name")}><Input disabled={s.isDemo} autoComplete="name" value={v.name} onChange={(e) => f.set("name", e.target.value)} /></Field>
          <Field label="Username" hint="Changing it breaks old links and badges." error={f.error("username")}><Input disabled={s.isDemo} autoCapitalize="none" value={v.username} onChange={(e) => f.set("username", e.target.value)} /></Field>
          <Field label="College" error={f.error("college")}><CollegeInput value={v.college ?? ""} onChange={(x) => f.set("college", x)} /></Field>
          <Field label="Graduation year" error={f.error("batch") && "Enter a year from 2000 to 2040"}><Input type="number" min={2000} max={2040} value={v.batch === undefined || Number.isNaN(v.batch) ? "" : v.batch} onChange={(e) => f.set("batch", e.target.valueAsNumber)} /></Field>
          <Field label="Course" error={f.error("course")}><Input value={v.course} onChange={(e) => f.set("course", e.target.value)} /></Field>
          <Field label="Track" hint="Decides which leaderboard you are on." error={f.error("track")}><Select value={v.track} onChange={(e) => f.set("track", e.target.value as S["track"])}><option value="DEVELOPER">Developer</option><option value="DESIGNER">Designer</option></Select></Field>
        </div>
        <Field label="Headline" error={f.error("headline")}><Input value={v.headline} onChange={(e) => f.set("headline", e.target.value)} /></Field>
        <Field label="About you" error={f.error("bio")}><Area value={v.bio} onChange={(e) => f.set("bio", e.target.value)} /></Field>
        <fieldset><legend className="label mb-2 text-lg">Banner</legend><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Object.entries(BANNERS).map(([id, b]) => <label key={id} className="block border-4 border-line has-checked:border-red has-focus-visible:outline-2 has-focus-visible:outline-bone"><input type="radio" name="banner" className="sr-only" checked={v.banner === id} onChange={() => f.set("banner", id)} /><Banner id={id} className="block aspect-[3/1] w-full" /><span className="label block bg-panel px-2 py-1">{b.name}</span></label>)}</div></fieldset>
        <SkillEditor value={v.skills ?? []} onChange={(x) => f.set("skills", x)} error={f.error("skills")} />
        <Save f={f} />
      </form>
    </Block>
  );
}

const BOARD_NAMES: Record<(typeof BOARDS)[number], string> = { OVERALL: "Main leaderboard", COLLEGE: "College leaderboard", BATCH: "Batch leaderboard", SKILL: "Skill leaderboards", IMPROVED: "Most improved" };
function Privacy({ s }: { s: S }) {
  const toast = useToast();
  const f = useForm(privacySchema, { visibility: s.visibility, showCollege: s.showCollege, showAccounts: s.showAccounts, openToRecruiters: s.openToRecruiters, leftBoards: s.leftBoards as (typeof BOARDS)[number][], sections: s.sections }, async (v) => { await api.patch("/me/privacy", v); toast("Privacy settings saved."); });
  const v = f.values;
  const left = v.leftBoards!, sections = v.sections!;
  const move = (i: number, by: number) => { const x = [...sections]; [x[i], x[i + by]] = [x[i + by]!, x[i]!]; f.set("sections", x); };
  return (
    <Block id="privacy" title="Privacy">
      <form {...f.form} className="grid gap-8">
        <div>
          <Toggle label="Public profile" hint="When this is off, nobody else can open your profile, projects, card or badge, and you leave every leaderboard." checked={v.visibility === "PUBLIC"} onChange={(x) => f.set("visibility", x ? "PUBLIC" : "PRIVATE")} />
          <Toggle label="Show my college" checked={v.showCollege!} onChange={(x) => f.set("showCollege", x)} />
          <Toggle label="Show connected accounts" checked={v.showAccounts!} onChange={(x) => f.set("showAccounts", x)} />
          <Toggle label="Let recruiters contact me" hint="Lists your verified work in the recruiter view. Your email stays private until you reply." checked={v.openToRecruiters!} onChange={(x) => f.set("openToRecruiters", x)} />
        </div>
        <fieldset><legend className="label mb-1 text-lg">Leaderboards</legend><p className="mb-2 text-[0.9375rem] text-grey">Untick a board to leave it. Your score stays the same.</p><div className="grid sm:grid-cols-2">{BOARDS.map((b) => <Toggle key={b} label={BOARD_NAMES[b]} checked={!left.includes(b)} onChange={(x) => f.set("leftBoards", x ? left.filter((y) => y !== b) : [...left, b])} />)}</div></fieldset>
        <fieldset><legend className="label mb-1 text-lg">Profile sections</legend><p className="mb-2 text-[0.9375rem] text-grey">Choose the order, and untick what should stay hidden.</p>
          <ol>{sections.map((x, i) => <li key={x.id} className="flex items-center gap-2 border-t border-line"><div className="flex-1"><Toggle label={SECTION_NAMES[x.id]} checked={x.visible} onChange={(on) => f.set("sections", sections.map((y) => (y.id === x.id ? { ...y, visible: on } : y)))} /></div><IconButton label={`Move ${SECTION_NAMES[x.id]} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={20} aria-hidden /></IconButton><IconButton label={`Move ${SECTION_NAMES[x.id]} down`} disabled={i === sections.length - 1} onClick={() => move(i, 1)}><ArrowDown size={20} aria-hidden /></IconButton></li>)}</ol>
        </fieldset>
        <Save f={f} />
      </form>
    </Block>
  );
}

const GITHUB: Record<string, [string, boolean]> = { connected: ["GitHub connected.", true], cancelled: ["GitHub was not connected, because the request was cancelled.", false], expired: ["That GitHub request expired. Try again.", false], taken: ["That GitHub account is already connected to another profile.", false], failed: ["GitHub did not answer as expected. Try again in a minute.", false] };
function Accounts({ s }: { s: S }) {
  const { run, busy } = useAction();
  const config = useConfig();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const result = params.get("github");
  useEffect(() => { if (result) { const [t, ok] = GITHUB[result] ?? GITHUB.failed!; toast(t, ok); setParams({}, { replace: true }); } }, [result, toast, setParams]);
  const [proof, setProof] = useState<{ handle: string; code: string } | null>(null);
  const cf = useForm(codeforcesSchema, { handle: "" }, async (v) => setProof(await api.post("/connect/codeforces/start", v)));
  const github = s.accounts.find((a) => a.provider === "GITHUB");
  const forces = s.accounts.find((a) => a.provider === "CODEFORCES");
  const remove = (p: string, name: string) => <ConfirmButton label="Disconnect" title={`Disconnect ${name}`} done={`${name} disconnected.`} onConfirm={() => api.del(`/connect/${p}`)}>The points this account earned are removed from your score.</ConfirmButton>;
  const start = () => run(async () => { location.assign((await api.post<{ url: string }>("/connect/github/start")).url); });
  return (
    <Block id="accounts" title="Connected accounts">
      {s.isDemo && <p className="mb-5 border-l-4 border-red bg-panel px-4 py-3">The demo account shows sample connections. Real accounts cannot be connected or removed here.</p>}
      <div className="border-t border-line py-5"><h3 className="text-3xl">GitHub</h3>
        {github ? <><p className="mb-3">{github.handle}, {github.repos ?? 0} public repositories, updated {date(github.refreshedAt)}</p>{!s.isDemo && <div className="flex gap-3">{config?.features.github && <Button small busy={busy} onClick={start}>Update from GitHub</Button>}{remove("github", "GitHub")}</div>}</>
          : <><p className="mb-3 max-w-[60ch] text-grey">You approve the connection on GitHub. Rankerrrz reads your public repositories once and does not keep access.</p>{config && !config.features.github ? <p>GitHub sign-in is not set up on this server.</p> : <Button small busy={busy} disabled={s.isDemo} onClick={start}>Connect GitHub</Button>}</>}
      </div>
      <div className="border-t border-line py-5"><h3 className="text-3xl">Codeforces</h3>
        {forces ? <><p className="mb-3">{forces.handle}, rating {forces.rating}, updated {date(forces.refreshedAt)}</p>{!s.isDemo && <div className="flex gap-3"><Button small busy={busy} onClick={() => run(() => api.post("/connect/codeforces/refresh"), "Rating updated.")}>Update rating</Button>{remove("codeforces", "Codeforces")}</div>}</>
          : proof ? <div className="grid gap-4"><ol className="list-decimal space-y-1 pl-5"><li>Open your <Out href="https://codeforces.com/settings/social">Codeforces settings</Out>.</li><li>Put <code className="bg-panel px-1.5 py-0.5">{proof.code}</code> in the Organization field and save.</li><li>Come back within 30 minutes and check.</li></ol><p className="text-grey">This proves that {proof.handle} is yours. You can clear the field afterwards.</p><div className="flex gap-3"><Button small primary busy={busy} onClick={async () => { if (await run(() => api.post("/connect/codeforces/confirm"), "Codeforces connected.")) setProof(null); }}>Check my profile</Button><Button small onClick={() => setProof(null)}>Cancel</Button></div></div>
          : !s.isDemo && <form {...cf.form} className="grid max-w-md gap-3"><Field label="Codeforces handle" hint="Next you prove that it is yours with a one-time code." error={cf.error("handle")}><Input autoCapitalize="none" value={cf.values.handle} onChange={(e) => cf.set("handle", e.target.value)} /></Field><FormError error={cf.problem} /><Button small type="submit" busy={cf.busy} className="justify-self-start">Get a code</Button></form>}
      </div>
    </Block>
  );
}

function Security({ s }: { s: S }) {
  const [deleting, setDeleting] = useState(false);
  if (s.isDemo) return <Block id="security" title="Security"><p className="border-l-4 border-red bg-panel px-4 py-3">The demo account is shared, so its email and password cannot be changed and it cannot be deleted.</p></Block>;
  return (
    <Block id="security" title="Security">
      <div className="grid gap-10 md:grid-cols-2"><EmailForm s={s} /><PasswordForm /></div>
      <div className="mt-10 border-t border-line pt-6"><h3 className="mb-2 text-3xl">Delete account</h3><p className="mb-4 max-w-[60ch] text-grey">Removes your profile, projects, uploads, teams you own and every score. It cannot be undone.</p><Button onClick={() => setDeleting(true)}>Delete account</Button><Modal title="Delete account" open={deleting} onClose={() => setDeleting(false)}><DeleteForm /></Modal></div>
    </Block>
  );
}
function EmailForm({ s }: { s: S }) {
  const toast = useToast();
  const f = useForm(changeEmailSchema, { email: "", password: "" }, async (v) => { await api.post("/auth/email", v); toast(`Open the link we sent to ${v.email} to finish.`); });
  return <form {...f.form} className="grid content-start gap-4"><h3 className="text-3xl">Change email</h3><p className="break-all text-grey">Now: {s.email}</p><Field label="New email" error={f.error("email")}><Input type="email" autoComplete="email" value={f.values.email} onChange={(e) => f.set("email", e.target.value)} /></Field><Field label="Your password" error={f.error("password")}><Input type="password" autoComplete="current-password" value={f.values.password} onChange={(e) => f.set("password", e.target.value)} /></Field><FormError error={f.problem} /><Button type="submit" busy={f.busy} className="justify-self-start">Send confirmation</Button></form>;
}
function PasswordForm() {
  const toast = useToast();
  const signIn = useSignIn();
  const f = useForm(changePasswordSchema, { current: "", password: "" }, async (v) => { signIn(await api.post<Session>("/auth/password", v)); toast("Password changed. Other devices were logged out."); });
  return <form {...f.form} className="grid content-start gap-4"><h3 className="text-3xl">Change password</h3><p className="text-grey">Logs you out on every other device.</p><Field label="Current password" error={f.error("current")}><Input type="password" autoComplete="current-password" value={f.values.current} onChange={(e) => f.set("current", e.target.value)} /></Field><Field label="New password" error={f.error("password")}><Input type="password" autoComplete="new-password" value={f.values.password} onChange={(e) => f.set("password", e.target.value)} /></Field><FormError error={f.problem} /><Button type="submit" busy={f.busy} className="justify-self-start">Change password</Button></form>;
}
function DeleteForm() {
  const signIn = useSignIn();
  const go = useNavigate();
  const f = useForm(deleteAccountSchema, { password: "" }, async (v) => { const s = await api.post<Session>("/auth/delete", v); go("/"); signIn(s); });
  return <form {...f.form} className="grid gap-5"><p className="text-lg">Enter your password to delete your account and everything in it, now and for good.</p><Field label="Password" error={f.error("password")}><Input type="password" autoComplete="current-password" value={f.values.password} onChange={(e) => f.set("password", e.target.value)} /></Field><FormError error={f.problem} /><Button type="submit" primary busy={f.busy} className="justify-self-start">Delete my account</Button></form>;
}

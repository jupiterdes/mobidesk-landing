import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { emailSchema, loginSchema, registerSchema, resetSchema } from "../../../shared/schemas";
import { Emblem } from "../components/art";
import { Button, ButtonLink, Field, FormError, Input } from "../components/ui";
import { api, type ApiError, type Session } from "../lib/api";
import { useAction, useConfig, useForm, useMe, useSignIn, useTitle } from "../lib/hooks";
import { TIERS } from "../../../shared/ranks";

function Shell({ title, children }: { title: string; children: ReactNode }) {
  useTitle(title);
  return (
    <div className="wrap grid gap-10 pt-10 md:grid-cols-12 md:pt-16">
      <div className="md:col-span-7 lg:col-span-6"><h1 className="mb-8 text-[clamp(3.5rem,10vw,7.5rem)]">{title}</h1><div className="max-w-[30rem]">{children}</div></div>
      <ol aria-hidden className="hidden flex-col items-end justify-end gap-4 self-end md:col-span-5 md:flex lg:col-span-6">
        {[...TIERS].reverse().map((t, i) => <li key={t.id} className="flex items-center gap-4 border-b border-line pb-4" style={{ width: `${100 - i * 11}%` }}><Emblem tier={t} size={44} /><span className="head translate-y-1 text-3xl">{t.name}</span></li>)}
      </ol>
    </div>
  );
}
const NoMail = () => (useConfig()?.features.email === false ? <p className="mb-6 border-l-4 border-red bg-panel px-4 py-3">This server has no email service yet, so confirmation and reset links cannot reach your inbox. The site administrator can find them in the server's mail folder.</p> : null);
const safeNext = (v: string | null) => (v && /^\/(?![/\\])/.test(v) ? v : "/dashboard");

export function Login() {
  const signIn = useSignIn();
  const go = useNavigate();
  const [params] = useSearchParams();
  const me = useMe();
  const config = useConfig();
  const { run, busy } = useAction();
  const next = safeNext(params.get("next"));
  const f = useForm(loginSchema, { email: "", password: "" }, async (v) => { signIn(await api.post<Session>("/auth/login", v)); go(next); });
  if (me) return <Navigate to={next} replace />;
  const resend = () => run(() => api.post("/auth/resend", { email: f.values.email }), "If that address needs confirming, a new link is on its way.");
  return (
    <Shell title="Log in">
      <form {...f.form} className="grid gap-5">
        <Field label="Email" error={f.error("email")}><Input type="email" autoComplete="email" value={f.values.email} onChange={(e) => f.set("email", e.target.value)} /></Field>
        <Field label="Password" error={f.error("password")}><Input type="password" autoComplete="current-password" value={f.values.password} onChange={(e) => f.set("password", e.target.value)} /></Field>
        <FormError error={f.problem} />
        {f.problem?.code === "UNVERIFIED" && <Button small busy={busy} onClick={resend} className="justify-self-start">Send a new link</Button>}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><Button type="submit" primary busy={f.busy}>Log in</Button><Link to="/forgot" className="link">Forgot your password?</Link></div>
      </form>
      {config?.features.demo && (
        <div className="mt-10 border-t border-line pt-6">
          <p className="mb-4 text-grey">Look around a filled account first. It uses sample data and needs no registration.</p>
          <Button busy={busy} onClick={() => run(async () => { signIn(await api.post<Session>("/auth/demo")); go("/dashboard"); })}>Try demo</Button>
        </div>
      )}
      <p className="mt-8">New here? <Link to="/signup" className="link">Create an account</Link></p>
    </Shell>
  );
}

export function Signup() {
  const [sent, setSent] = useState("");
  const { run, busy } = useAction();
  const me = useMe();
  const f = useForm(registerSchema, { name: "", email: "", password: "" }, async (v) => { await api.post("/auth/register", v); setSent(v.email); });
  if (me && !me.isDemo) return <Navigate to="/dashboard" replace />;
  if (sent)
    return (
      <Shell title="Check your inbox">
        <NoMail />
        <p className="text-lg">We sent a link to <strong className="break-all">{sent}</strong>. Open it to confirm your email and set up your profile. It works once and expires in 24 hours.</p>
        <div className="mt-6 flex flex-wrap gap-3"><Button busy={busy} onClick={() => run(() => api.post("/auth/resend", { email: sent }), "Sent again.")}>Send again</Button><Button onClick={() => setSent("")}>Use another email</Button></div>
      </Shell>
    );
  return (
    <Shell title="Create account">
      <NoMail />
      <form {...f.form} className="grid gap-5">
        <Field label="Name" error={f.error("name")}><Input autoComplete="name" value={f.values.name} onChange={(e) => f.set("name", e.target.value)} /></Field>
        <Field label="Email" hint="Any address works. It is never shown on your profile." error={f.error("email")}><Input type="email" autoComplete="email" value={f.values.email} onChange={(e) => f.set("email", e.target.value)} /></Field>
        <Field label="Password" hint="At least 10 characters." error={f.error("password")}><Input type="password" autoComplete="new-password" value={f.values.password} onChange={(e) => f.set("password", e.target.value)} /></Field>
        <FormError error={f.problem} />
        <Button type="submit" primary busy={f.busy} className="justify-self-start">Create account</Button>
      </form>
      <p className="mt-8">Already have an account? <Link to="/login" className="link">Log in</Link></p>
    </Shell>
  );
}

export function Forgot() {
  const [sent, setSent] = useState(false);
  const f = useForm(emailSchema, { email: "" }, async (v) => { await api.post("/auth/forgot", v); setSent(true); });
  return (
    <Shell title="Reset password">
      <NoMail />
      {sent ? <p className="text-lg">If an account uses <strong className="break-all">{f.values.email}</strong>, a reset link is on its way. It expires in one hour.</p> : (
        <form {...f.form} className="grid gap-5">
          <Field label="Email" error={f.error("email")}><Input type="email" autoComplete="email" value={f.values.email} onChange={(e) => f.set("email", e.target.value)} /></Field>
          <FormError error={f.problem} />
          <Button type="submit" primary busy={f.busy} className="justify-self-start">Send reset link</Button>
        </form>
      )}
      <p className="mt-8"><Link to="/login" className="link">Back to log in</Link></p>
    </Shell>
  );
}

export function Reset() {
  const signIn = useSignIn();
  const go = useNavigate();
  const token = useSearchParams()[0].get("token") ?? "";
  const f = useForm(resetSchema, { token, password: "" }, async (v) => { signIn(await api.post<Session>("/auth/reset", v)); go("/dashboard"); });
  return (
    <Shell title="New password">
      <form {...f.form} className="grid gap-5">
        <Field label="New password" hint="At least 10 characters. You will be logged out everywhere else." error={f.error("password")}><Input type="password" autoComplete="new-password" value={f.values.password} onChange={(e) => f.set("password", e.target.value)} /></Field>
        <FormError error={f.error("token") ? "This link is incomplete. Request a new one." : f.problem} />
        <Button type="submit" primary busy={f.busy} className="justify-self-start">Save password</Button>
      </form>
      <p className="mt-8"><Link to="/forgot" className="link">Request a new link</Link></p>
    </Shell>
  );
}

/** Confirms an emailed token once, then shows the result. */
function useToken<T>(path: string) {
  const token = useSearchParams()[0].get("token") ?? "";
  const [state, setState] = useState<{ data?: T; error?: ApiError }>({});
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api.get("/auth/me").then(() => api.post<T>(path, { token })).then((data) => setState({ data }), (error) => setState({ error }));
  }, [path, token]);
  return state;
}
export function Verify() {
  const { data, error } = useToken<Session>("/auth/verify");
  const signIn = useSignIn();
  const go = useNavigate();
  useEffect(() => { if (data) { signIn(data); go(data.user?.onboarded ? "/dashboard" : "/onboarding", { replace: true }); } });
  return <Shell title={error ? "Link not valid" : "Confirming"}>{error ? <><p className="mb-6 text-lg">{error.fields.token ? "This link is incomplete." : error.message}</p><ButtonLink to="/login">Log in to get a new link</ButtonLink></> : <p role="status" className="text-lg">Checking your link.</p>}</Shell>;
}
export function RecruiterConfirm() {
  const { data, error } = useToken<{ to: string }>("/recruiter-confirm");
  return <Shell title={error ? "Link not valid" : data ? "Message sent" : "Sending"}>{error ? <p className="mb-6 text-lg">{error.fields.token ? "This link is incomplete." : error.message}</p> : data ? <p className="mb-6 text-lg">{data.to} has your message and can reply to you by email.</p> : <p role="status" className="text-lg">Checking your link.</p>}<ButtonLink to="/recruiters">Back to recruiter view</ButtonLink></Shell>;
}

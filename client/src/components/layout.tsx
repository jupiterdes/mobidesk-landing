import { useQueryClient } from "@tanstack/react-query";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from "react-router";
import { api, COOKIES_BLOCKED, type Session } from "../lib/api";
import { useMe, useSession, useSignIn } from "../lib/hooks";
import type { Me } from "../lib/types";
import { Logo } from "./art";
import { Avatar, Button, ButtonLink, Empty, Load } from "./ui";

const PUBLIC = [["/leaderboard/developers", "Leaderboard"], ["/teams", "Teams"], ["/challenges", "Challenges"], ["/recruiters", "Recruiters"]] as const;
const own = (me: Me) => [
  ["/dashboard", "Dashboard"], [`/u/${me.username}`, "My profile"], ...(me.role === "STUDENT" ? [["/rank", "Explain my rank"]] : []), ...(me.role !== "STUDENT" ? [["/mentor", "Mentor review"]] : []), ...(me.role === "ADMIN" ? [["/admin", "Admin"]] : []), ["/settings", "Settings"],
] as [string, string][];

/** Shown when a write fails because the browser never sends our cookies back, which is common inside another page's frame. */
export function CookieNotice() {
  const { pathname, search } = useLocation();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const show = () => setShown(true);
    addEventListener(COOKIES_BLOCKED, show);
    return () => removeEventListener(COOKIES_BLOCKED, show);
  }, []);
  if (!shown) return null;
  return (
    <div role="alert" className="border-t border-line bg-bone text-navy">
      <p className="wrap flex flex-wrap items-center gap-x-4 gap-y-1 py-3">Your browser is blocking cookies here, so you cannot log in. {window.self === window.top ? "Allow cookies for this site, then reload the page." : <a href={pathname + search} target="_blank" rel="noopener" className="font-semibold underline decoration-2 underline-offset-4">Open Rankerrrz in its own tab</a>}</p>
    </div>
  );
}

export function Layout() {
  const me = useMe();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);
  const signIn = useSignIn();
  const go = useNavigate();
  const logout = async () => { signIn(await api.post<Session>("/auth/logout")); go("/"); };
  const mine = me?.onboarded ? own(me) : [];
  const item = "label flex min-h-11 items-center border-b-2 border-transparent px-1 text-lg hover:border-bone aria-[current=page]:border-red";
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="label absolute left-2 top-2 z-50 -translate-y-20 bg-bone px-4 py-2 text-navy focus:translate-y-0">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-line bg-navy">
        <div className="wrap flex h-16 items-center gap-6">
          <Link to="/" className="flex items-center gap-2" aria-label="Rankerrrz home"><Logo /><span className="head translate-y-[2px] text-[2.1rem]">Rankerrrz</span></Link>
          <nav aria-label="Main" className="hidden gap-6 lg:flex">{PUBLIC.map(([to, t]) => <NavLink key={to} to={to} aria-current={pathname.startsWith("/leaderboard") && to.startsWith("/leaderboard") ? "page" : undefined} className={item}>{t}</NavLink>)}</nav>
          <div className="ml-auto flex items-center gap-3">
            {!me && <Link to="/login" className={`${item} hidden sm:flex`}>Log in</Link>}
            {!me && <ButtonLink to="/signup" small className="hidden sm:inline-flex">Create account</ButtonLink>}
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu" className={`label flex min-h-11 items-center gap-2.5 px-1 text-lg ${me ? "" : "lg:hidden"}`}>
              {me && <Avatar of={me} size={36} />}<span className={me ? "sr-only sm:not-sr-only sm:max-w-40 sm:truncate" : "sr-only"}>{me ? <><span className="sr-only">Menu, </span>{me.name}</> : "Menu"}</span>{open ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          </div>
        </div>
        {open && (
          <nav id="menu" aria-label="Menu" className="wipe absolute right-0 top-full max-h-[calc(100dvh-4rem)] w-full overflow-y-auto border-b border-line bg-panel p-5 sm:w-80 sm:border-l">
            <div className="lg:hidden">{PUBLIC.map(([to, t]) => <NavLink key={to} to={to} className={item}>{t}</NavLink>)}</div>
            {mine.length > 0 && <div className="mt-2 border-t border-line pt-2 lg:mt-0 lg:border-0 lg:pt-0">{mine.map(([to, t]) => <NavLink key={to} to={to} className={item}>{t}</NavLink>)}</div>}
            {me ? <Button small className="mt-4" onClick={logout}>Log out</Button> : <div className="mt-4 flex gap-3"><ButtonLink to="/login" small>Log in</ButtonLink><ButtonLink to="/signup" small primary>Create account</ButtonLink></div>}
          </nav>
        )}
        <CookieNotice />
      </header>
      {me?.isDemo && (
        <aside aria-label="Demo account" className="bg-bone text-navy">
          <p className="wrap label flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-[1.0625rem]">Demo account. Everyone here is sample data and it resets every day. <Link to="/signup" className="underline decoration-2 underline-offset-4">Create your own account</Link></p>
        </aside>
      )}
      <main id="main" tabIndex={-1} className="flex-1 pb-20 outline-none"><div key={pathname} className="wipe"><Outlet /></div></main>
      <footer className="border-t border-line">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-6">
          <span className="flex items-center gap-2"><Logo size={22} /><span className="head translate-y-[2px] text-2xl">Rankerrrz</span></span>
          <nav aria-label="Footer" className="label flex flex-wrap gap-x-6 text-[1.0625rem]">{[...PUBLIC, ["/credits", "Credits"] as const].map(([to, t]) => <Link key={to} to={to} className="flex min-h-11 items-center hover:underline">{t}</Link>)}</nav>
        </div>
      </footer>
      <ScrollRestoration />
    </div>
  );
}

/** Route guard for convenience only. The server checks every request itself. */
export function Guard({ roles, setup }: { roles?: Me["role"][]; setup?: boolean }) {
  const q = useSession();
  const { pathname, search } = useLocation();
  const qc = useQueryClient();
  if (!q.data) return <div className="wrap py-16"><Load q={{ ...q, refetch: () => qc.invalidateQueries({ queryKey: ["session"] }) }}>{() => null}</Load></div>;
  const me = q.data.user;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  if (!me.onboarded && !setup) return <Navigate to="/onboarding" replace />;
  if (me.onboarded && setup) return <Navigate to="/dashboard" replace />;
  if (roles && !roles.includes(me.role)) return <div className="wrap py-16"><Empty title="Not your area" action={<ButtonLink to="/dashboard">Go to your dashboard</ButtonLink>}>This page is for {roles.includes("MENTOR") ? "mentors" : "administrators"}.</Empty></div>;
  return <Outlet />;
}

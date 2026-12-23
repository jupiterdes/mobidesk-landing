import type { ComponentType } from "react";
import { type RouteObject, useRouteError } from "react-router";
import { Guard, Layout } from "./components/layout";
import { Button, Empty, Loading } from "./components/ui";
import * as Auth from "./pages/Auth";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";

const lazy = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default });
function Broken() {
  console.error(useRouteError());
  return <div className="wrap py-16"><Empty title="This page stopped working" action={<Button onClick={() => location.reload()}>Reload</Button>}>Your saved work is safe. Reload to try again.</Empty></div>;
}

/** Keep in step with KNOWN in server/src/lib/page.ts. */
export const routes: RouteObject[] = [{
  path: "/", Component: Layout, HydrateFallback: () => <div className="wrap py-16"><Loading /></div>,
  children: [{
    errorElement: <Broken />,
    children: [
      { index: true, Component: Landing },
      { path: "login", Component: Auth.Login }, { path: "signup", Component: Auth.Signup }, { path: "forgot", Component: Auth.Forgot }, { path: "reset", Component: Auth.Reset }, { path: "verify", Component: Auth.Verify },
      { path: "u/:username", lazy: lazy(() => import("./pages/Profile")) },
      { path: "p/:id", lazy: lazy(() => import("./pages/ProjectPage")) },
      { path: "leaderboard/:track?", lazy: lazy(() => import("./pages/Leaderboard")) },
      { path: "teams", lazy: lazy(() => import("./pages/Teams")) }, { path: "teams/:id", lazy: lazy(() => import("./pages/TeamPage")) },
      { path: "challenges", lazy: lazy(() => import("./pages/Challenges")) }, { path: "challenges/:id", lazy: lazy(() => import("./pages/ChallengePage")) },
      { path: "recruiters", lazy: lazy(() => import("./pages/Recruiters")) }, { path: "recruiters/confirm", Component: Auth.RecruiterConfirm },
      { path: "credits", lazy: lazy(() => import("./pages/Credits")) },
      { element: <Guard setup />, children: [{ path: "onboarding", lazy: lazy(() => import("./pages/Onboarding")) }] },
      { element: <Guard />, children: [
        { path: "dashboard", lazy: lazy(() => import("./pages/Dashboard")) }, { path: "accounts", lazy: lazy(() => import("./pages/Accounts")) }, { path: "rank", lazy: lazy(() => import("./pages/Rank")) }, { path: "settings", lazy: lazy(() => import("./pages/Settings")) },
        { path: "projects/new", lazy: lazy(() => import("./pages/ProjectEdit")) }, { path: "p/:id/edit", lazy: lazy(() => import("./pages/ProjectEdit")) },
      ] },
      { element: <Guard roles={["MENTOR", "ADMIN"]} />, children: [{ path: "mentor", lazy: lazy(() => import("./pages/Mentor")) }] },
      { element: <Guard roles={["ADMIN"]} />, children: [{ path: "admin", lazy: lazy(() => import("./pages/Admin")) }] },
      { path: "*", Component: NotFound },
    ],
  }],
}];

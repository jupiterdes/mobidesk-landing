import { useNavigate } from "react-router";
import { onboardingSchema } from "../../../shared/schemas";
import { CollegeInput, SkillEditor } from "../components/skills";
import { Button, Field, FormError, Input, PageHead } from "../components/ui";
import { api, type Session } from "../lib/api";
import { useForm, useMe, useSignIn, useTitle } from "../lib/hooks";

export default function Onboarding() {
  useTitle("Set up your profile");
  const me = useMe()!;
  const signIn = useSignIn();
  const go = useNavigate();
  const f = useForm(onboardingSchema, { username: "", track: "DEVELOPER", college: "", batch: NaN, course: "", headline: "", skills: [] }, async (v) => {
    await api.post("/me/onboarding", v);
    signIn(await api.get<Session>("/auth/me"));
    go("/dashboard");
  });
  const v = f.values;
  return (
    <>
      <PageHead title="Set up your profile">Hello {me.name}. You can change all of this later in settings.</PageHead>
      <form {...f.form} className="wrap"><div className="grid max-w-[760px] gap-10">
        <fieldset className="border-t border-line pt-6"><legend className="sr-only">Track</legend><p className="head mb-4 text-4xl">What do you make?</p>
          <div className="grid gap-3 sm:grid-cols-2">{([["DEVELOPER", "Developer", "You publish projects with code or a live demo."], ["DESIGNER", "Designer", "You publish case studies with a problem and a process."]] as const).map(([k, t, d]) => (
            <label key={k} className="cut grid grid-cols-[auto_1fr] gap-x-4 border-l-4 border-line bg-panel p-5 has-checked:border-red"><input type="radio" name="track" className="mt-1 size-5" checked={v.track === k} onChange={() => f.set("track", k)} /><span><span className="head block text-4xl">{t}</span><span className="text-grey">{d}</span></span></label>
          ))}</div>
          <p className="mt-3 text-grey">You are ranked against others in the same track.</p>
        </fieldset>
        <div className="grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
          <Field label="Username" hint="Your profile address: /u/username" error={f.error("username")}><Input autoCapitalize="none" autoComplete="username" value={v.username} onChange={(e) => f.set("username", e.target.value)} /></Field>
          <Field label="College" error={f.error("college")}><CollegeInput value={v.college} onChange={(x) => f.set("college", x)} /></Field>
          <Field label="Graduation year" hint="This is your batch." error={f.error("batch") && "Enter a year from 2000 to 2040"}><Input type="number" inputMode="numeric" min={2000} max={2040} value={Number.isNaN(v.batch) ? "" : v.batch} onChange={(e) => f.set("batch", e.target.valueAsNumber)} /></Field>
          <Field label="Course (optional)" error={f.error("course")}><Input value={v.course} onChange={(e) => f.set("course", e.target.value)} /></Field>
          <div className="sm:col-span-2"><Field label="Headline (optional)" hint="One line about what you do." error={f.error("headline")}><Input value={v.headline} onChange={(e) => f.set("headline", e.target.value)} /></Field></div>
        </div>
        <div className="border-t border-line pt-6"><SkillEditor value={v.skills} onChange={(s) => f.set("skills", s)} error={f.error("skills")} /></div>
        <div><FormError error={f.problem} /><Button type="submit" primary busy={f.busy} className="mt-4">Create profile</Button></div>
      </div></form>
    </>
  );
}

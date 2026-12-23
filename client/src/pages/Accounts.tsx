import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { isTiered, PLATFORM_MAX, platformById, platformPoints, PLATFORMS, showValue, type Platform } from "../../../shared/platforms";
import { claimSchema, handleSchema } from "../../../shared/schemas";
import { PlatformLogo } from "../components/art";
import { ConfirmButton } from "../components/dialogs";
import { AccountList } from "../components/platforms";
import { Block, Button, Field, FormError, Input, Load, Modal, Out, PageHead, Select } from "../components/ui";
import { api } from "../lib/api";
import { useAction, useApi, useConfig, useForm, useTitle, useToast } from "../lib/hooks";
import type { Accounts as Data } from "../lib/types";

const GITHUB: Record<string, [string, boolean]> = { connected: ["GitHub connected.", true], cancelled: ["GitHub was not connected, because the request was cancelled.", false], expired: ["That GitHub request expired. Try again.", false], taken: ["That GitHub account is already connected to another profile.", false], failed: ["GitHub did not answer as expected. Try again in a minute.", false] };

export default function Accounts() {
  useTitle("Your accounts");
  const q = useApi<Data>("/me/accounts");
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const result = params.get("github");
  useEffect(() => { if (result) { const [t, ok] = GITHUB[result] ?? GITHUB.failed!; toast(t, ok); setParams({}, { replace: true }); } }, [result, toast, setParams]);
  return (
    <>
      <PageHead title="Your accounts">Connect every platform you use. Each is worth up to {PLATFORM_MAX} points and they all add up.</PageHead>
      <div className="wrap"><Load q={q} rows={6}>{(d) => <Body d={d} />}</Load></div>
    </>
  );
}

function Body({ d }: { d: Data }) {
  const { run, busy } = useAction();
  const [adding, setAdding] = useState<Platform | null>(null);
  const mine = PLATFORMS.filter((p) => p.tracks.includes(d.track));
  const open = mine.filter((p) => !d.accounts.some((a) => a.provider === p.id));
  const total = d.accounts.reduce((n, a) => n + (a.current ? a.points : 0), 0);
  return (
    <>
      {d.isDemo && <p className="mb-6 rounded-md bg-panel px-4 py-3">The demo account cannot connect real accounts. Create your own account to try it.</p>}
      {d.accounts.length > 0 && (
        <Block title={`Connected, ${total} points`}>
          <AccountList detail list={d.accounts} actions={d.isDemo ? undefined : (a) => { const p = platformById(a.provider)!; return <>
            {p.mode === "auto" ? <Button small busy={busy} onClick={() => run(() => api.post(`/connect/${p.id}/refresh`), `${p.name} updated.`)}>Update now</Button> : <Button small onClick={() => setAdding(p)}>Send a new number</Button>}
            <ConfirmButton label="Disconnect" title={`Disconnect ${p.name}`} done={`${p.name} disconnected.`} onConfirm={() => api.del(`/connect/${p.id}`)}>The points this account earned are removed from your score.</ConfirmButton>
          </>; }} />
        </Block>
      )}
      {open.length > 0 && <Block title={d.accounts.length ? "Add more" : "Choose a platform"}><ul className="grid gap-x-14 md:grid-cols-2">{open.map((p) => {
        const r = d.reviews.find((x) => x.provider === p.id);
        return (
          <li key={p.id} className="flex items-center gap-4 border-b border-line py-4">
            <PlatformLogo id={p.id} />
            <div className="min-w-0 flex-1"><p className="label">{p.name}</p><p className="text-sm text-dust">{r?.status === "PENDING" ? `Waiting for a mentor to confirm ${showValue(p, r.claim)}. Keep ${r.code} on your profile until then.` : r?.feedback ? `Not confirmed: ${r.feedback}` : `Up to ${p.levels.at(-1)![2]} points. ${p.mode === "auto" ? "Updates daily." : "A mentor confirms it."}`}</p></div>
            {!d.isDemo && <Button small aria-label={`Connect ${p.name}`} onClick={() => setAdding(p)}>{r?.status === "PENDING" ? "Send again" : "Connect"}</Button>}
          </li>
        );
      })}</ul></Block>}
      <Modal title={`Connect ${adding?.name ?? ""}`} open={!!adding} onClose={() => setAdding(null)}>{adding && <Connect p={adding} onDone={() => setAdding(null)} />}</Modal>
    </>
  );
}

function Connect({ p, onDone }: { p: Platform; onDone: () => void }) {
  const oauth = useConfig()?.features.github && p.id === "github";
  const { run, busy } = useAction();
  const toast = useToast();
  const [proof, setProof] = useState<{ handle: string; code: string } | null>(null);
  const start = useForm(handleSchema, { handle: "" }, async (v) => setProof(await api.post(`/connect/${p.id}/start`, v)));
  const tiered = isTiered(p);
  const done = useForm(claimSchema, tiered ? { value: 0 } : {}, async (v) => {
    const r = await api.post<{ pending: boolean }>(`/connect/${p.id}/confirm`, v);
    toast(r.pending ? "Sent. A mentor will open your profile and confirm the number." : `${p.name} connected.`);
    onDone();
  });
  const levels = (
    <table className="mt-8 w-full text-left text-sm"><caption className="label mb-2 text-left text-base">What it is worth</caption><tbody>{p.levels.map(([min, name, points]) => <tr key={min} className="border-t border-line"><td className="py-1.5">{name}{!name.includes("+") && !tiered && min > 0 && <span className="text-dust"> from {min.toLocaleString("en-IN")}</span>}</td><td className="num py-1.5 text-right">{points} points</td></tr>)}</tbody></table>
  );
  if (oauth) return <><p className="mb-5">You approve the connection on GitHub. Rankerrrz reads your public repositories and does not keep access.</p><Button primary busy={busy} onClick={() => run(async () => { location.assign((await api.post<{ url: string }>("/connect/github/oauth")).url); })}>Continue to GitHub</Button>{levels}</>;
  if (!proof) return (
    <form {...start.form} className="grid gap-5">
      {p.about && <p className="text-dust">{p.about}</p>}
      <Field label={p.handle.label} hint="Next you prove that it is yours with a one-time code." error={start.error("handle")}><Input autoCapitalize="none" autoComplete="off" value={start.values.handle} onChange={(e) => start.set("handle", e.target.value)} /></Field>
      <FormError error={start.problem} /><Button type="submit" primary busy={start.busy} className="justify-self-start">Get a code</Button>{levels}
    </form>
  );
  const v = done.values.value;
  return (
    <form {...done.form} className="grid gap-5">
      <ol className="list-decimal space-y-3 pl-5 marker:text-dust">
        <li>Open <Out href={p.url(proof.handle)}>your {p.name} profile</Out> and edit it.</li>
        <li>Paste this code. Where: {p.place}. <code className="mt-2 block w-fit select-all rounded-sm bg-panel px-3 py-2 text-lg">{proof.code}</code></li>
        <li>{p.mode === "auto" ? "Save, come back within an hour and check. You can remove the code afterwards." : "Save and keep it there until a mentor has confirmed your number."}</li>
      </ol>
      {p.mode === "review" && (
        <Field label={`Your ${p.metric}`} hint={v !== undefined && !Number.isNaN(v) ? `Worth about ${platformPoints(p, v)} points once confirmed.` : "Exactly as your profile shows it."} error={done.error("value")}>
          {tiered ? <Select value={v ?? 0} onChange={(e) => done.set("value", Number(e.target.value))}>{p.levels.map(([n, name]) => <option key={n} value={n}>{name}</option>)}</Select> : <Input type="number" min={0} inputMode="numeric" value={v ?? ""} onChange={(e) => done.set("value", e.target.value === "" ? undefined : e.target.valueAsNumber)} />}
        </Field>
      )}
      <FormError error={done.problem} />
      <div className="flex flex-wrap gap-3"><Button type="submit" primary busy={done.busy}>{p.mode === "auto" ? "Check my profile" : "Send to a mentor"}</Button><Button onClick={() => setProof(null)}>Back</Button></div>
    </form>
  );
}

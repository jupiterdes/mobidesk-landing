import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { applySchema, inviteSchema } from "../../../shared/schemas";
import { ConfirmButton } from "../components/dialogs";
import { Slots } from "../components/slots";
import { Area, Block, Button, ButtonLink, Field, FormError, Input, Load, Modal, PageHead, Person, SampleTag } from "../components/ui";
import { api } from "../lib/api";
import { useAction, useApi, useForm, useMe, useTitle, useToast } from "../lib/hooks";
import type { Slot, Team } from "../lib/types";
import NotFound from "./NotFound";

export default function TeamPage() {
  const { id = "" } = useParams();
  const q = useApi<Team>(`/teams/${id}`);
  useTitle(q.data?.name ?? "Team");
  if (q.error && "status" in q.error && q.error.status === 404) return <NotFound what="This team does not exist any more." />;
  return q.data ? <Page t={q.data} /> : <div className="wrap py-16"><Load q={q}>{() => null}</Load></div>;
}

function Page({ t }: { t: Team }) {
  const me = useMe();
  const go = useNavigate();
  const { run, busy } = useAction();
  const [slot, setSlot] = useState<Slot | null>(null);
  const mine = t.requests?.find((r) => r.mine);
  const world = !me || me.isSample === t.owner.isSample;
  const canApply = t.status === "OPEN" && world && !t.isMember && !t.isOwner && !mine && (!me || me.role === "STUDENT");
  const role = (id: string) => t.slots.find((s) => s.id === id)?.role ?? "a role";
  const answer = (id: string, a: string, done: string) => run(() => api.post(`/teams/requests/${id}/${a}`), done);
  const actions = (s: Slot) => {
    if (!s.user) {
      if (t.isOwner && t.status === "OPEN") return <Button small className="mt-3" aria-label={`Invite someone as ${s.role}`} onClick={() => setSlot(s)}>Invite</Button>;
      if (canApply) return me ? <Button small primary className="mt-3" aria-label={`Apply as ${s.role}`} onClick={() => setSlot(s)}>Apply</Button> : <ButtonLink small to={`/login?next=/teams/${t.id}`} className="mt-3">Log in to apply</ButtonLink>;
      return null;
    }
    const self = s.user.username === me?.username;
    return !s.isOwner && (t.isOwner || self) ? <Button small busy={busy} className="mt-3" aria-label={self ? "Leave the team" : `Remove ${s.user.name}`} onClick={() => run(() => api.post(`/teams/${t.id}/slots/${s.id}/clear`), self ? "You left the team." : `${s.user!.name} removed.`)}>{self ? "Leave" : "Remove"}</Button> : null;
  };
  return (
    <>
      <PageHead title={t.name} aside={t.isOwner && <><Button small busy={busy} onClick={() => run(() => api.post(`/teams/${t.id}/status/${t.status === "OPEN" ? "CLOSED" : "OPEN"}`), t.status === "OPEN" ? "The team is hidden from the finder." : "The team is listed again.")}>{t.status === "OPEN" ? "Stop recruiting" : "Recruit again"}</Button><ConfirmButton label="Delete team" title="Delete team" done="Team deleted." onConfirm={async () => { await api.del(`/teams/${t.id}`); go("/teams"); }}>Everyone loses access to this page and pending requests are dropped.</ConfirmButton></>}>
        <span className="text-bone">{t.pitch}</span>{t.goal && <span className="mt-2 block">Goal: {t.goal}</span>}{t.owner.isSample && <SampleTag className="mt-2" />}
      </PageHead>
      <div className="wrap">
        {t.status === "CLOSED" && <p className="mb-6 border-l-4 border-red bg-panel px-4 py-3">This team is not looking for people right now.</p>}
        {!world && <p className="mb-6 border-l-4 border-red bg-panel px-4 py-3">This is a sample team, so you cannot join it.</p>}
        {mine && <div className="mb-6 flex flex-wrap items-center gap-4 border-l-4 border-red bg-panel px-4 py-3">{mine.kind === "INVITE" ? <><span>You are invited as {role(mine.slotId)}.</span><Button small primary busy={busy} onClick={() => answer(mine.id, "accept", `You joined ${t.name}.`)}>Join</Button><Button small busy={busy} onClick={() => answer(mine.id, "decline", "Invite declined.")}>Decline</Button></> : <><span>You applied as {role(mine.slotId)}. The owner has not answered yet.</span><Button small busy={busy} onClick={() => answer(mine.id, "cancel", "Application withdrawn.")}>Withdraw</Button></>}</div>}
        <Slots team={t} actions={actions} />
        {t.isOwner && <div className="mt-12"><Block title="Requests">{t.requests?.length ? <ul>{t.requests.map((r) => <li key={r.id} className="grid gap-3 border-t border-line py-4 first:border-0 md:grid-cols-[1fr_auto] md:items-center"><div className="min-w-0"><Person of={r.user} sub={r.kind === "INVITE" ? `Invited as ${role(r.slotId)}` : `Applied as ${role(r.slotId)}`} />{r.message && <p className="mt-2">{r.message}</p>}</div><div className="flex gap-2">{r.kind === "INVITE" ? <Button small busy={busy} onClick={() => answer(r.id, "cancel", "Invite cancelled.")}>Cancel invite</Button> : <><Button small primary busy={busy} onClick={() => answer(r.id, "accept", `${r.user.name} joined.`)}>Accept</Button><Button small busy={busy} onClick={() => answer(r.id, "decline", "Application declined.")}>Decline</Button></>}</div></li>)}</ul> : <p className="text-grey">Applications and sent invites appear here.</p>}</Block></div>}
      </div>
      <Modal title={t.isOwner ? "Invite" : "Apply"} open={!!slot} onClose={() => setSlot(null)}>{slot && <RequestForm t={t} slot={slot} onClose={() => setSlot(null)} />}</Modal>
    </>
  );
}
function RequestForm({ t, slot, onClose }: { t: Team; slot: Slot; onClose: () => void }) {
  const toast = useToast();
  const invite = t.isOwner;
  const f = useForm(invite ? inviteSchema : applySchema.extend({ username: inviteSchema.shape.username.optional() }), { slotId: slot.id, message: "", username: invite ? "" : undefined } as { slotId: string; message: string; username: string }, async (v) => { await api.post(`/teams/${t.id}/${invite ? "invite" : "apply"}`, v); toast(invite ? "Invite sent." : `Your application went to ${t.owner.name}.`); onClose(); });
  return (
    <form {...f.form} className="grid gap-5"><p className="text-lg">{slot.role} on {t.name}</p>
      {invite && <Field label="Username" error={f.error("username")}><Input autoCapitalize="none" value={f.values.username} onChange={(e) => f.set("username", e.target.value)} /></Field>}
      <Field label="Message (optional)" hint={invite ? undefined : "What you would bring, and when you have time."} error={f.error("message")}><Area value={f.values.message} onChange={(e) => f.set("message", e.target.value)} /></Field>
      <FormError error={f.problem} /><Button type="submit" primary busy={f.busy} className="justify-self-start">{invite ? "Send invite" : "Send application"}</Button>
    </form>
  );
}

import { useState } from "react";
import { achievementSchema, memberSchema } from "../../../shared/schemas";
import { api } from "../lib/api";
import { useAction, useForm, useToast } from "../lib/hooks";
import type { Achievement, Upload } from "../lib/types";
import { Area, Button, Field, FormError, Input, Modal } from "./ui";

export function AchievementDialog({ item, open, onClose }: { item: Achievement | null; open: boolean; onClose: () => void }) {
  return <Modal title={item ? "Edit achievement" : "Add achievement"} open={open} onClose={onClose}><AchievementForm item={item} onClose={onClose} /></Modal>;
}
function AchievementForm({ item, onClose }: { item: Achievement | null; onClose: () => void }) {
  const f = useForm(achievementSchema, { title: item?.title ?? "", issuer: item?.issuer ?? "", date: item?.date.slice(0, 10) ?? "", evidenceUrl: item?.evidenceUrl ?? "", description: item?.description ?? "" }, async (v) => {
    await (item ? api.put(`/me/achievements/${item.id}`, v) : api.post("/me/achievements", v));
    onClose();
  });
  return (
    <form {...f.form} className="grid gap-5">
      {item?.verified && <p className="border-l-4 border-red bg-panel px-4 py-3">Saving changes removes the verification, because a mentor approved the current wording.</p>}
      <Field label="Title" error={f.error("title")}><Input value={f.values.title} onChange={(e) => f.set("title", e.target.value)} /></Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Given by" error={f.error("issuer")}><Input value={f.values.issuer} onChange={(e) => f.set("issuer", e.target.value)} /></Field>
        <Field label="Date" error={f.error("date")}><Input type="date" value={f.values.date} onChange={(e) => f.set("date", e.target.value)} /></Field>
      </div>
      <Field label="Evidence link" hint="A certificate, result page or announcement. Mentors need this to verify." error={f.error("evidenceUrl")}><Input type="url" value={f.values.evidenceUrl ?? ""} onChange={(e) => f.set("evidenceUrl", e.target.value)} /></Field>
      <Field label="Details (optional)" error={f.error("description")}><Area value={f.values.description} onChange={(e) => f.set("description", e.target.value)} /></Field>
      <FormError error={f.problem} />
      <Button type="submit" primary busy={f.busy} className="justify-self-start">Save</Button>
    </form>
  );
}

export function MemberForm({ projectId }: { projectId: string }) {
  const toast = useToast();
  const f = useForm(memberSchema, { username: "", role: "" }, async (v) => { await api.post(`/projects/${projectId}/members`, v); f.set("username", ""); f.set("role", ""); toast("Invite sent. They appear here once they accept."); });
  return (
    <form {...f.form} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
      <Field label="Username" error={f.error("username")}><Input autoCapitalize="none" value={f.values.username} onChange={(e) => f.set("username", e.target.value)} /></Field>
      <Field label="Their role" error={f.error("role")}><Input value={f.values.role} onChange={(e) => f.set("role", e.target.value)} /></Field>
      <Button type="submit" busy={f.busy} className="justify-self-start sm:mt-[1.85rem]">Invite</Button>
      <div className="sm:col-span-3"><FormError error={f.problem} /></div>
    </form>
  );
}

export function UploadButton({ label, avatar, disabled, onDone }: { label: string; avatar?: boolean; disabled?: boolean; onDone: (u: Upload) => void }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const pick = async (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast("Images must be 5 MB or smaller.", false);
    const data = new FormData();
    data.set("file", file);
    setBusy(true);
    try { onDone(await api.post<Upload>(`/me/uploads${avatar ? "?use=avatar" : ""}`, data)); } catch (e) { toast((e as Error).message, false); } finally { setBusy(false); }
  };
  return (
    <label className={`btn btn-small w-fit has-focus-visible:outline-2 has-focus-visible:-outline-offset-4 has-focus-visible:outline-bone ${disabled || busy ? "pointer-events-none text-grey" : ""}`}>
      {busy ? "Uploading..." : label}
      <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={disabled || busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );
}

/** Asks before something that cannot be undone. */
export function ConfirmButton({ label, title, children, onConfirm, done }: { label: string; title: string; children: string; onConfirm: () => Promise<unknown>; done?: string }) {
  const [open, setOpen] = useState(false);
  const { run, busy } = useAction();
  return (
    <>
      <Button small onClick={() => setOpen(true)}>{label}</Button>
      <Modal title={title} open={open} onClose={() => setOpen(false)}>
        <p className="text-lg">{children}</p>
        <div className="mt-6 flex flex-wrap gap-3"><Button primary busy={busy} onClick={async () => { if (await run(onConfirm, done)) setOpen(false); }}>{label}</Button><Button onClick={() => setOpen(false)}>Cancel</Button></div>
      </Modal>
    </>
  );
}

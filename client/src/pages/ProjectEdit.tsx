import { useNavigate, useParams } from "react-router";
import { projectSchema } from "../../../shared/schemas";
import { UploadButton } from "../components/dialogs";
import { Area, Button, ButtonLink, Empty, Field, FormError, Input, Load, PageHead } from "../components/ui";
import { api } from "../lib/api";
import { useApi, useForm, useMe, useTitle } from "../lib/hooks";
import type { Project, Track } from "../lib/types";
import { useState } from "react";

export default function ProjectEdit() {
  const { id } = useParams();
  const me = useMe()!;
  const q = useApi<Project>(id ? `/projects/${id}` : null);
  useTitle(id ? "Edit project" : "New project");
  if (!id) return <Form kind={me.track} />;
  if (q.data && !q.data.isOwner) return <div className="wrap py-16"><Empty title="Not your project" action={<ButtonLink to={`/p/${id}`}>View project</ButtonLink>}>Only the owner can edit it.</Empty></div>;
  return q.data ? <Form key={id} project={q.data} kind={q.data.kind} /> : <div className="wrap py-16"><Load q={q}>{() => null}</Load></div>;
}

function Form({ project: p, kind }: { project?: Project; kind: Track }) {
  const go = useNavigate();
  const demo = useMe()!.isDemo;
  const [stack, setStack] = useState(p?.stack.join(", ") ?? "");
  const [previews, setPreviews] = useState<Record<string, string>>(() => Object.fromEntries([[p?.coverId, p?.cover], [p?.beforeId, p?.before], [p?.afterId, p?.after], ...(p?.images.map((i) => [i.uploadId, i.url]) ?? [])].filter(([k]) => k)));
  const f = useForm(projectSchema, {
    kind, title: p?.title ?? "", summary: p?.summary ?? "", description: p?.description ?? "", role: p?.role ?? "", stack: p?.stack ?? [], liveUrl: p?.liveUrl ?? "", repoUrl: p?.repoUrl ?? "", prototypeUrl: p?.prototypeUrl ?? "",
    problem: p?.problem ?? "", process: p?.process ?? "", outcome: p?.outcome ?? "", coverId: p?.coverId ?? null, beforeId: p?.beforeId ?? null, afterId: p?.afterId ?? null, images: p?.images.map((i) => ({ uploadId: i.uploadId, alt: i.alt })) ?? [],
  }, async (v) => {
    const r = p ? await api.put<{ id: string }>(`/projects/${p.id}`, v) : await api.post<{ id: string }>("/projects", v);
    go(`/p/${r.id}`);
  });
  const v = f.values;
  const design = v.kind === "DESIGNER";
  type Text = "title" | "summary" | "description" | "role" | "liveUrl" | "repoUrl" | "prototypeUrl" | "problem" | "process" | "outcome";
  const text = (key: Text, label: string, hint?: string, area = false) => (
    <Field label={label} hint={hint} error={f.error(key)}>{area ? <Area rows={6} value={v[key] ?? ""} onChange={(e) => f.set(key, e.target.value)} /> : <Input type={key.endsWith("Url") ? "url" : "text"} value={v[key] ?? ""} onChange={(e) => f.set(key, e.target.value)} />}</Field>
  );
  const image = (key: "coverId" | "beforeId" | "afterId", label: string) => (
    <div className="grid content-start gap-2">
      <p className="label text-base">{label}</p>
      {v[key] && <img src={previews[v[key]]} alt="" className="aspect-[3/2] w-full bg-panel object-cover" />}
      <div className="flex flex-wrap gap-2"><UploadButton label={v[key] ? "Replace" : "Choose image"} disabled={demo} onDone={(u) => { setPreviews((x) => ({ ...x, [u.id]: u.url })); f.set(key, u.id); }} />{v[key] && <Button small aria-label={`Remove ${label}`} onClick={() => f.set(key, null)}>Remove</Button>}</div>
      {f.error(key) && <p className="font-medium text-coral">{f.error(key)}</p>}
    </div>
  );
  const group = "grid gap-5 border-t border-line py-8";
  return (
    <>
      <PageHead title={p ? "Edit project" : "New project"}>{p?.verified ? "Saving changes removes the verification, because a mentor approved the current version." : "It is saved as a draft first. You decide when to publish."}</PageHead>
      <form {...f.form} className="wrap"><div className="max-w-[860px]">
        <div className={group}>
          <fieldset><legend className="label mb-2 text-base">Type</legend><div className="flex flex-wrap gap-x-8">{([["DEVELOPER", "Development project"], ["DESIGNER", "Design case study"]] as const).map(([k, t]) => <label key={k} className="label flex min-h-11 items-center gap-2.5 text-base"><input type="radio" name="kind" className="size-5" checked={v.kind === k} onChange={() => f.set("kind", k)} />{t}</label>)}</div></fieldset>
          {text("title", "Title")}{text("summary", "Summary", "One sentence: what it does and for whom.")}{text("role", "Your role", "What you did yourself, for example Backend and deployment.")}
          <Field label={design ? "Tools" : "Stack"} hint="Separate with commas." error={f.error("stack")}><Input value={stack} onChange={(e) => { setStack(e.target.value); f.set("stack", e.target.value.split(",").map((s) => s.trim()).filter(Boolean)); }} /></Field>
        </div>
        <div className={`${group} sm:grid-cols-2`}>
          {design ? text("prototypeUrl", "Prototype link") : text("liveUrl", "Live demo")}{design ? text("liveUrl", "Live site (optional)") : text("repoUrl", "Repository")}
        </div>
        <div className={group}>
          {design ? <>{text("problem", "Problem", "Who had it, and how you know.", true)}{text("process", "Process", "What you tried, tested and rejected.", true)}</> : text("description", "How it works", "The main decisions and the hardest part.", true)}
          {text("outcome", "Outcome", "What changed. Include what did not work.", true)}
        </div>
        <div className={group}>
          <h2 className="text-xl">Images</h2>
          <p className="text-dust">{demo ? "Uploads are switched off in the demo account." : "JPG, PNG or WebP, up to 5 MB each."}</p>
          <div className="grid gap-6 sm:grid-cols-3">{image("coverId", "Cover")}{design && image("beforeId", "Before")}{design && image("afterId", "After")}</div>
          <div><p className="label mb-2 text-base">Gallery</p>
            <ul className="mb-3 grid gap-4">{v.images.map((img, i) => (
              <li key={img.uploadId} className="grid items-start gap-3 sm:grid-cols-[160px_1fr_auto]"><img src={previews[img.uploadId]} alt="" className="aspect-[3/2] w-full bg-panel object-cover" />
                <Field label="Description" hint="Shown as the caption and read by screen readers." error={f.error(`images.${i}.alt`)}><Input value={img.alt} onChange={(e) => f.set("images", v.images.map((x, n) => (n === i ? { ...x, alt: e.target.value } : x)))} /></Field>
                <Button small className="sm:mt-8" aria-label={`Remove gallery image ${i + 1}`} onClick={() => f.set("images", v.images.filter((_, n) => n !== i))}>Remove</Button></li>
            ))}</ul>
            {v.images.length < 10 && <UploadButton label="Add image" disabled={demo} onDone={(u) => { setPreviews((x) => ({ ...x, [u.id]: u.url })); f.set("images", [...v.images, { uploadId: u.id, alt: "" }]); }} />}
          </div>
        </div>
        <FormError error={f.problem} />
        <div className="mt-6 flex flex-wrap gap-3"><Button type="submit" primary busy={f.busy}>{p ? "Save changes" : "Save draft"}</Button><ButtonLink to={p ? `/p/${p.id}` : "/dashboard"}>Cancel</ButtonLink></div>
      </div></form>
    </>
  );
}

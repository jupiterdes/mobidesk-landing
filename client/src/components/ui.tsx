import { Check, X } from "lucide-react";
import { cloneElement, useEffect, useId, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Link } from "react-router";
import type { ApiError } from "../lib/api";
import type { Card, Verified } from "../lib/types";

export const date = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

type Look = { primary?: boolean; small?: boolean };
const look = ({ primary, small }: Look, extra = "") => `btn ${primary ? "btn-primary" : ""} ${small ? "btn-small" : ""} ${extra}`;
export const Button = ({ primary, small, busy, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & Look & { busy?: boolean }) => (
  <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy} className={look({ primary, small }, className)}>{busy ? "Working..." : children}</button>
);
export const ButtonLink = ({ to, primary, small, className, children }: Look & { to: string; className?: string; children: ReactNode }) => <Link to={to} className={look({ primary, small }, className)}>{children}</Link>;
export const ButtonAnchor = ({ primary, small, className, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & Look) => <a {...p} className={look({ primary, small }, className)} />;
/** User-supplied links: new tab, no referrer and no ranking credit. */
export const Out = ({ href, children, className = "link" }: { href: string; children: ReactNode; className?: string }) => <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className={className}>{children}</a>;

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactElement<Record<string, unknown>> }) {
  const id = useId();
  const notes = [hint && `${id}h`, error && `${id}e`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="label text-base">{label}</label>
      {cloneElement(children, { id, "aria-describedby": notes, "aria-invalid": error ? true : undefined })}
      {hint && <p id={`${id}h`} className="text-[0.9375rem] text-dust">{hint}</p>}
      {error && <p id={`${id}e`} className="font-medium text-coral">{error}</p>}
    </div>
  );
}
export const Input = ({ className = "", ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`field ${className}`} />;
export const Area = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className="field" />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className="field" />;
export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="grid min-h-11 grid-cols-[auto_1fr] items-start gap-x-3 py-2">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-5" />
      <span><span className="label text-base">{label}</span>{hint && <span className="block text-[0.9375rem] text-dust">{hint}</span>}</span>
    </label>
  );
}
export const FormError = ({ error }: { error: ApiError | string | null | undefined }) =>
  error ? <p role="alert" className="rounded-md bg-panel px-4 py-3">{typeof error === "string" ? error : error.message}</p> : null;

export const SampleTag = ({ className = "" }: { className?: string }) => <span className={`inline-block rounded-full border border-dust px-2 py-1 align-middle text-xs leading-none text-dust ${className}`}>Sample</span>;
export const VerifiedTag = ({ v, verb = "Verified" }: { v: Verified | null; verb?: string }) =>
  v ? <span className="label inline-flex items-start gap-1.5 text-aurora"><Check size={18} strokeWidth={3} className="shrink-0" aria-hidden /> <span>{verb} by {v.by}, {date(v.at)}</span></span>
    : <span className="label text-dust">Self-reported</span>;

export function Avatar({ of, size = 44 }: { of: Pick<Card, "name" | "avatar">; size?: number }) {
  const initials = of.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-line" style={{ width: size, height: size }} aria-hidden>
      {of.avatar ? <img src={of.avatar} alt="" width={size} height={size} className="size-full object-cover" /> : <span className="label" style={{ fontSize: size * 0.38 }}>{initials}</span>}
    </span>
  );
}
export const Person = ({ of, sub }: { of: Card; sub?: ReactNode }) => (
  <span className="flex min-w-0 items-center gap-3">
    <Avatar of={of} />
    <span className="min-w-0">
      <Link to={`/u/${of.username}`} className="label block truncate text-base hover:underline">{of.name}</Link>
      <span className="block truncate text-[0.9375rem] text-dust">{sub ?? of.college ?? (of.track === "DEVELOPER" ? "Developer" : "Designer")}</span>
    </span>
  </span>
);

export const PageHead = ({ title, children, aside }: { title: string; children?: ReactNode; aside?: ReactNode }) => (
  <header className="wrap grid gap-6 pb-8 pt-10 md:grid-cols-12 md:items-end md:pt-14">
    <div className="md:col-span-8">
      <h1 className="text-3xl md:text-4xl">{title}</h1>
      {children && <div className="mt-3 max-w-[58ch] text-dust">{children}</div>}
    </div>
    {aside && <div className="flex flex-wrap gap-3 md:col-span-4 md:justify-end">{aside}</div>}
  </header>
);
export const Block = ({ id, title, action, children }: { id?: string; title: string; action?: ReactNode; children: ReactNode }) => (
  <section id={id} className="border-t border-line py-8" aria-label={title}>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl md:text-2xl">{title}</h2>{action}</div>
    {children}
  </section>
);

export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-line px-6 py-8">
    <p className="head text-lg">{title}</p>
    {children && <p className="mt-2 max-w-[56ch] text-dust">{children}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);
export const Loading = ({ rows = 4 }: { rows?: number }) => (
  <div role="status" className="grid gap-2"><span className="sr-only">Loading</span>{Array.from({ length: rows }, (_, i) => <div key={i} className="pulse h-16" />)}</div>
);
/** Loading and failure states for a query. Children render only with data. */
export function Load<T>({ q, children, rows }: { q: { data?: T; error: Error | null; refetch: () => unknown }; children: (data: T) => ReactNode; rows?: number }) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.error) return <Empty title="This did not load" action={<Button onClick={() => q.refetch()}>Try again</Button>}>{q.error.message}</Empty>;
  return <Loading rows={rows} />;
}

export function Modal({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} className="m-auto w-[min(640px,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-lg border border-line bg-void text-star">
      {open && (
        <div className="rise p-5 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <h2 id={id} className="text-xl sm:text-2xl">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-line"><X aria-hidden /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
export const Pager = ({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) =>
  total <= size ? null : (
    <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
      <Button small disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <span className="label">Page {page} of {Math.ceil(total / size)}</span>
      <Button small disabled={page * size >= total} onClick={() => onPage(page + 1)}>Next</Button>
    </nav>
  );

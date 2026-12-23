import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLocation } from "react-router";
import type { z } from "zod";
import { api, ApiError, type Session } from "./api";
import type { Config, Me } from "./types";

export const useSession = () => useQuery({ queryKey: ["session"], queryFn: () => api.get<Session>("/auth/me"), staleTime: 60_000 });
export const useMe = (): Me | null => useSession().data?.user ?? null;
export const useConfig = () => useQuery({ queryKey: ["config"], queryFn: () => api.get<Config>("/config"), staleTime: Infinity }).data;
export const useApi = <T,>(path: string | null) => useQuery({ queryKey: ["api", path], queryFn: () => api.get<T>(path!), enabled: !!path });

/** Stores the session returned by an auth call and drops everything loaded for the previous user. */
export function useSignIn() {
  const qc = useQueryClient();
  return (s: Session) => {
    qc.removeQueries({ queryKey: ["api"] });
    qc.setQueryData(["session"], s);
  };
}

export const useTitle = (title: string) => useEffect(() => { document.title = title === "Rankerrrz" ? "Rankerrrz: all your ranks in one place" : `${title} | Rankerrrz`; }, [title]);

/** Scrolls to #anchors that only exist once data has loaded. */
export function useHash(ready: boolean) {
  const { hash } = useLocation();
  useEffect(() => { if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [ready, hash]);
}

interface Note { id: number; text: string; ok: boolean }
const Notes = createContext<(text: string, ok?: boolean) => void>(() => undefined);
export const useToast = () => useContext(Notes);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const next = useRef(0);
  const show = useCallback((text: string, ok = true) => {
    const id = next.current++;
    setNotes((n) => [...n.slice(-2), { id, text, ok }]);
    setTimeout(() => setNotes((n) => n.filter((x) => x.id !== id)), ok ? 4500 : 8000);
  }, []);
  return (
    <Notes.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-4 z-50 grid gap-2 sm:left-auto sm:w-96">
        {notes.map((n) => <p key={n.id} className={`rise rounded-md border bg-panel px-4 py-3 font-medium ${n.ok ? "border-aurora" : "border-coral"}`}>{n.text}</p>)}
      </div>
    </Notes.Provider>
  );
}

/** Runs a write, reports the result and refreshes everything on screen. */
export function useAction() {
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await work();
      if (done) toast(done);
      await qc.invalidateQueries({ queryKey: ["api"] });
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : "That did not work.", false);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { run, busy };
}

/** Form state checked by the same schema the server uses. */
export function useForm<S extends z.ZodType>(schema: S, initial: z.input<S>, submit: (v: z.output<S>) => Promise<unknown>) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Focus moves to the first problem after a failed submit only, never while someone is typing.
  const [failures, setFailures] = useState(0);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(true);
  const ref = useRef<HTMLFormElement>(null);
  const qc = useQueryClient();
  useEffect(() => {
    if (failures) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failures]);
  const set = <K extends keyof z.input<S>>(key: K, value: z.input<S>[K]) => {
    setValues((v) => ({ ...(v as object), [key]: value }) as z.input<S>);
    setSaved(false);
    if (errors[key as string]) setErrors(({ [key as string]: _, ...rest }) => rest);
  };
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setProblem(null);
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues) next[i.path.join(".") || "form"] ??= i.message;
      setFailures((n) => n + 1);
      return setErrors(next);
    }
    setErrors({});
    setBusy(true);
    try {
      await submit(parsed.data);
      setSaved(true);
      await qc.invalidateQueries({ queryKey: ["api"] });
    } catch (err) {
      const e = err instanceof ApiError ? err : new ApiError(0, "CLIENT", "That did not work. Try again.");
      setErrors(e.fields);
      setFailures((n) => n + 1);
      if (!Object.keys(e.fields).length) setProblem(e);
    } finally {
      setBusy(false);
    }
  };
  /** The first message for a field, including nested ones such as `slots.1.role`. */
  const error = (key: string) => errors[key] ?? Object.entries(errors).find(([k]) => k.startsWith(`${key}.`))?.[1];
  return { values, set, error, problem, busy, saved, form: { ref, onSubmit, noValidate: true } };
}

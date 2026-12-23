import { useId, useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useApi } from "../lib/hooks";
import { Button, Input } from "./ui";
import { IconButton } from "./icon";

export interface Skill { name: string; level: number }
const COMMON = ["TypeScript", "JavaScript", "Python", "Java", "C++", "React", "Node.js", "PostgreSQL", "Docker", "Machine Learning", "Algorithms", "Flutter", "Figma", "UI Design", "UX Research", "Prototyping", "Interaction Design", "Typography", "Accessibility", "Design Systems"];

export function SkillEditor({ value, onChange, error }: { value: Skill[]; onChange: (v: Skill[]) => void; error?: string }) {
  const [name, setName] = useState("");
  const id = useId();
  const patch = (i: number, s: Partial<Skill>) => onChange(value.map((x, n) => (n === i ? { ...x, ...s } : x)));
  const move = (i: number, by: number) => { const v = [...value]; [v[i], v[i + by]] = [v[i + by]!, v[i]!]; onChange(v); };
  const add = () => {
    const n = name.trim();
    if (!n || value.some((s) => s.name.toLowerCase() === n.toLowerCase())) return;
    onChange([...value, { name: n, level: 50 }]);
    setName("");
  };
  return (
    <fieldset>
      <legend className="label text-lg">Skills</legend>
      <p className="mb-3 text-[0.9375rem] text-grey">Set each level yourself, out of 100. Your first three go on your player card. Up to 12.</p>
      <ul className="mb-4">
        {value.map((s, i) => (
          <li key={s.name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 border-t border-line py-2 sm:grid-cols-[10rem_1fr_auto]">
            <span className="label text-lg [overflow-wrap:anywhere]">{s.name}</span>
            <span className="order-last col-span-2 flex items-center gap-3 sm:order-none sm:col-span-1">
              <input type="range" min={1} max={100} value={s.level} onChange={(e) => patch(i, { level: Number(e.target.value) })} aria-label={`${s.name} level`} className="h-9 min-w-0 flex-1" />
              <span className="head w-10 translate-y-0.5 text-right text-3xl">{s.level}</span>
            </span>
            <span className="flex"><IconButton label={`Move ${s.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={20} aria-hidden /></IconButton><IconButton label={`Move ${s.name} down`} disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowDown size={20} aria-hidden /></IconButton><IconButton label={`Remove ${s.name}`} onClick={() => onChange(value.filter((_, n) => n !== i))}><X size={20} aria-hidden /></IconButton></span>
          </li>
        ))}
      </ul>
      {value.length < 12 && (
        <div className="flex gap-3">
          <label htmlFor={id} className="sr-only">New skill</label>
          <Input id={id} list={`${id}l`} maxLength={40} placeholder="Skill name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}e` : undefined} />
          <datalist id={`${id}l`}>{COMMON.map((c) => <option key={c} value={c} />)}</datalist>
          <Button onClick={add} disabled={!name.trim()}>Add</Button>
        </div>
      )}
      {error && <p id={`${id}e`} className="mt-2 font-medium text-red">{error}</p>}
    </fieldset>
  );
}

export function CollegeInput({ value, onChange, ...p }: { value: string; onChange: (v: string) => void; [k: string]: unknown }) {
  const id = useId();
  const q = useApi<string[]>(value.trim().length >= 2 ? `/colleges?q=${encodeURIComponent(value.trim())}` : null);
  return <><Input {...p} list={id} autoComplete="organization" value={value} onChange={(e) => onChange(e.target.value)} /><datalist id={id}>{q.data?.map((c) => <option key={c} value={c} />)}</datalist></>;
}

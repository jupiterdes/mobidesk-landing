import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Slot, Team } from "../lib/types";
import { Avatar } from "./ui";

/** The lobby: filled roles are solid, open roles are outlined. */
export const Slots = ({ team, actions }: { team: Pick<Team, "slots">; actions?: (s: Slot) => ReactNode }) => (
  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
    {team.slots.map((s) => (
      <li key={s.id} className={`flex min-h-44 flex-col p-4 ${s.user ? "bg-panel" : "border-2 border-dashed border-dust border-b-sun"}`}>
        {s.user ? <Avatar of={s.user} size={52} /> : <span aria-hidden className="grid size-[52px] place-items-center text-sun"><Plus size={34} strokeWidth={2.5} /></span>}
        <span className="mt-auto pt-3"><span className="head block text-lg">{s.role}</span>{s.user ? <Link to={`/u/${s.user.username}`} className="label block text-base hover:underline">{s.user.name}{s.isOwner && <span className="text-dust">, owner</span>}</Link> : <span className="label block text-base text-sun">Open{s.skill && <span className="text-star">, {s.skill}</span>}</span>}</span>
        {actions?.(s)}
      </li>
    ))}
  </ul>
);

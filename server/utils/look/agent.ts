import { countBy } from "es-toolkit";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { AgentLook, LookEyes, LookShape } from "../../../shared/types/look.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ReadyLeads } from "../../../shared/utils/look/ready.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import * as Events from "../../db/events.ts";
import { Seating } from "../team/seating.ts";
import { TaskFiles } from "../workstream/file.ts";
import { Ink } from "./ink.ts";
import { LookStore } from "./store.ts";

export interface OwnLook {
  name: string;
  eyes?: LookEyes;
  shape?: LookShape;
}

export type LookReader = (key: string, own: OwnLook) => AgentLook;

const WORN: Partial<Record<Role, string>> = { AL: "flag", SL: "bulb" };

interface TeamHomes {
  offset: number;
  teams: ReadonlyMap<string, string>;
}

let held: TeamHomes | undefined;

// Every list of conversations asks this, so the teams' files are read again only after one changed.
const teamHomes = (): ReadonlyMap<string, string> => {
  const since = held && Events.read(held.offset, ["task.changed"]);
  if (held && since && !since.events.length) {
    held.offset = since.offset;
    return held.teams;
  }
  const offset = Events.end();
  const teams = TaskFiles.all().flatMap(({ slug, task }) =>
    Workstreams.isTeam(task) && task.domain ? [[slug.toLowerCase(), task.domain] as const] : [],
  );
  held = { offset, teams: new Map(teams) };
  return held.teams;
};

const reader = (): LookReader => {
  const [seats, looks, teams] = [Seating.all(), LookStore.all(), teamHomes()];
  const homeOf = (seat?: Seat) => {
    const domain = Seated.domainOf(seat, teams);
    return seat?.project && domain ? looks.get(LookStore.keyOf({ project: seat.project, domain })) : undefined;
  };
  return (key, { name, eyes, shape }) => {
    const seat = seats.get(key);
    const home = homeOf(seat);
    const role = seat?.role;
    const wear = role === "DL" ? home?.worn?.wear : role && WORN[role];
    const parts = role === "IC" ? { shape } : { wear };
    return filled({ color: home?.color, eyes: eyes ?? ReadyLeads.eyesOf(name), ...parts });
  };
};

export interface Apart {
  names: string[];
  others: string[];
  role?: Role;
}

const bornAs = (name: string): Required<Pick<AgentLook, "eyes" | "shape">> => {
  const { eyes, shape } = Ink.look(name);
  return { eyes: ReadyLeads.eyesOf(name) ?? eyes, shape };
};

const sightOf = (name: string, role?: Role): string => {
  const { eyes, shape } = bornAs(name);
  return role === "IC" ? `${shape} ${eyes}` : eyes;
};

const apart = ({ names, others, role }: Apart): string[] => {
  const seen = countBy(others, (name) => sightOf(name, role));
  const countOf = (name: string): number => seen[sightOf(name, role)] ?? 0;
  const fewest = Math.min(...names.map(countOf));
  return names.filter((name) => countOf(name) === fewest);
};

export const AgentLooks = { apart, bornAs, reader };

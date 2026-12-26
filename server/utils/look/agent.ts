import { countBy } from "es-toolkit";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { AgentLook, LookEyes, LookHead, LookShape } from "../../../shared/types/look.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Palette } from "../../../shared/utils/look/palette.ts";
import { LookParts } from "../../../shared/utils/look/parts.ts";
import { ReadyLeads } from "../../../shared/utils/look/ready.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import * as Events from "../../db/events.ts";
import { Projects } from "../project/index.ts";
import { Seating } from "../team/seating.ts";
import { TaskFiles } from "../workstream/file.ts";
import { Ink } from "./ink.ts";
import { LookStore } from "./store.ts";

export interface OwnLook {
  eyes?: LookEyes;
  head?: LookHead;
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
  held = { offset, teams: Seated.homesOf(TaskFiles.all()) };
  return held.teams;
};

const reader = (): LookReader => {
  const [seats, looks, teams] = [Seating.all(), LookStore.all(), teamHomes()];
  const leads = new Map(Projects.list().map(({ key, lead }) => [key, lead]));
  const homeOf = (seat?: Seat) => {
    const domain = Seated.domainOf(seat, teams);
    return seat?.project && domain ? looks.get(LookStore.keyOf({ project: seat.project, domain })) : undefined;
  };
  return (key, { eyes, head, shape }) => {
    const seat = seats.get(key);
    if (seat?.role === "PL" || seat?.role === "OA")
      return filled({ color: Palette.wornBy(leads.get(seat.project ?? "") ?? {}) });
    const home = homeOf(seat);
    const role = seat?.role;
    if (role === "DL") {
      const wear = home?.worn?.wear;
      return filled({ color: home?.color, eyes: ReadyLeads.eyesOn(wear), shape: head, wear });
    }
    const parts = LookParts.isLead(role) ? { shape: head, wear: role && WORN[role] } : { shape };
    return filled({ color: home?.color, eyes, ...parts });
  };
};

export type Sight = Required<Pick<AgentLook, "eyes" | "shape">>;

export interface Apart {
  names: string[];
  others: Sight[];
  role?: Role;
}

const bornAs = (name: string, role?: Role): Sight => {
  const { eyes, shape } = Ink.look(name, LookParts.isLead(role) ? "lead" : "member");
  return { eyes: role === "DL" ? ReadyLeads.eyesOn() : eyes, shape };
};

const rarest = (names: string[], countOf: (name: string) => number): string[] => {
  const fewest = Math.min(...names.map(countOf));
  return names.filter((name) => countOf(name) === fewest);
};

const textOf = ({ eyes, shape }: Sight): string => `${shape} ${eyes}`;

/** The names whose shape the fewest others have, and among those the ones whose eyes on it are rarest too. */
const apart = ({ names, others, role }: Apart): string[] => {
  const [shapes, sights] = [countBy(others, ({ shape }) => shape), countBy(others, textOf)];
  const byShape = rarest(names, (name) => shapes[bornAs(name, role).shape] ?? 0);
  return rarest(byShape, (name) => sights[textOf(bornAs(name, role))] ?? 0);
};

export const AgentLooks = { apart, bornAs, reader };

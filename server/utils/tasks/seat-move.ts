import { Refusal } from "../../../lib/refusal.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { Who } from "../../../shared/types/workstream/state.ts";
import { Places, type Moving } from "../team/place.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "../team/seating.ts";
import { TaskCaller, type Caller } from "../workstream/caller.ts";
import { Teams } from "./teams.ts";

const domainOf = (seat: Seat): string | undefined => seat.domain ?? Teams.inside(seat)?.task.domain;

const REACH: Partial<Record<Who, (own: Seat, seat: Seat) => boolean>> = {
  DL: (own, seat) => !!own.project && seat.project === own.project && domainOf(seat) === own.domain,
  PL: (own, seat) => !!own.project && seat.project === own.project,
};

const only = <T>(values: T[]): T | undefined => (new Set(values).size === 1 ? values[0] : undefined);

const whoMay = (seats: Seat[]): string => {
  const project = only(seats.map((seat) => seat.project));
  const domain = project ? only(seats.map(domainOf)) : undefined;
  const who = [
    ...(domain ? [`the Domain Lead of ${project}-${domain}`] : []),
    ...(project ? [`${project}'s Project Lead`] : []),
    SidecarConfig.user(),
  ];
  return new Intl.ListFormat("en", { type: "disjunction" }).format(who);
};

export interface SeatGate {
  caller: Caller;
  key: string;
  was: Seat;
  seat: Seat;
}

// A seat carries its role's grants, so only whoever owns that place changes it, and never the conversation itself.
const gate = ({ caller, key, was, seat }: SeatGate): void => {
  const seats = [was, seat];
  const isSelf = Moves.latest(key) === caller.key;
  if (isSelf && seat.role !== caller.seat?.role)
    throw new Refusal(`a conversation never moves itself into another role, so ${whoMay(seats)} moves it`, 2);
  const reaches = REACH[caller.who];
  const own = caller.seat;
  if (reaches && own && seats.every((one) => reaches(own, one))) return;
  throw new Refusal(`only ${whoMay(seats)} moves ${key} there`, 2);
};

export interface SeatMoving extends Omit<Moving, "was"> {
  key: string;
  session: string;
}

const run = ({ key, session, ...moving }: SeatMoving): Seat => {
  const caller = TaskCaller.of(session);
  const was = Seating.of(key);
  if (!was) throw new Refusal(`${key} is no agent of Sidecar's. \`start\` one there with your \`relay\` tool`, 2);
  const seat = Places.placed({ was, ...moving });
  if (caller.who !== "YOU") gate({ caller, key, was, seat });
  Places.sit({ key, was, seat });
  return seat;
};

export const SeatMove = { run };

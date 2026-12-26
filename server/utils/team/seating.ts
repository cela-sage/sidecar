import z from "zod";
import type { Seat, SeatPlace } from "../../../shared/types/conversation/status.ts";
import { Role, type Renamed, type TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Documents } from "../../db/documents.ts";
import { Moves } from "../conversation/list/move.ts";

const KIND = "seat";

const Held = z.object({
  role: z.enum(Role).optional(),
  agent: z.string().optional(),
  project: z.string().optional(),
  domain: z.string().optional(),
  team: z.string().optional(),
  ticket: z.string().optional(),
  probe: z.string().optional(),
});

const all = (): Map<string, Seat> => {
  const latest = Moves.follow();
  return new Map(Documents.all(KIND, Held).map(({ key, value }) => [latest(key), value]));
};

const of = (key: string): Seat | undefined => all().get(Moves.latest(key));

// One seat per conversation, replacing what its earlier keys held, and a move keeps the probe that started it.
const sit = (given: string, seat: Seat): void => {
  const key = Moves.latest(given);
  const probe = seat.probe ?? of(key)?.probe;
  for (const earlier of Moves.before(key)) if (earlier !== key) Documents.drop(KIND, earlier);
  Documents.put({ kind: KIND, key, value: probe ? { ...seat, probe } : seat });
};

const ofProbe = (probe: string): string[] => [...all()].filter(([, seat]) => seat.probe === probe).map(([key]) => key);

// A respawn moves the conversation without writing its seat again, so the row can sit under any key it held, and every one goes.
const unsit = (key: string): boolean =>
  Moves.before(Moves.latest(key))
    .map((held) => Documents.drop(KIND, held))
    .some(Boolean);

const isLead = (role?: Role): boolean => role === "DL" || role === "SL";

const placeOf = ({ slug, task }: TaskFile, role?: Role): SeatPlace => {
  const team = Workstreams.isTeam(task) ? slug : task.team;
  const at: SeatPlace = {
    ...filled({ project: task.project }),
    ...(Workstreams.isTicket(task) ? { ticket: slug } : {}),
  };
  if (team && !isLead(role)) return { ...at, team };
  return task.domain ? { ...at, domain: task.domain } : at;
};

const restamp = (change: (seat: Seat) => Seat | undefined): void => {
  for (const { key, value } of Documents.all(KIND, Held)) {
    const changed = change(value);
    if (changed) Documents.put({ kind: KIND, key, value: changed });
  }
};

const carryTeam = ({ from, to }: Renamed): void =>
  restamp((seat) => (seat.team === from ? { ...seat, team: to } : undefined));

export interface DomainCarry extends Renamed {
  project: string;
}

const carryDomain = ({ project, from, to }: DomainCarry): void =>
  restamp((seat) => (seat.project === project && seat.domain === from ? { ...seat, domain: to } : undefined));

export const Seating = { Held, KIND, all, carryDomain, carryTeam, of, ofProbe, placeOf, sit, unsit };

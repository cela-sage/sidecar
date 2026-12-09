import z from "zod";
import type { Place, Seat } from "../../../shared/types/session.ts";
import { Role, type TaskFile } from "../../../shared/types/task.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Documents } from "../../db/documents.ts";
import { Moves } from "./moves.ts";

const KIND = "seat";

const Held = z.object({
  role: z.enum(Role).optional(),
  agent: z.string().optional(),
  project: z.string().optional(),
  domain: z.string().optional(),
  team: z.string().optional(),
  ticket: z.string().optional(),
});

// One seat per conversation, so a seat written again after a clear or a respawn replaces the one its earlier keys held.
const sit = (given: string, seat: Seat): void => {
  const key = Moves.latest(given);
  for (const earlier of Moves.before(key)) if (earlier !== key) Documents.drop(KIND, earlier);
  Documents.put({ kind: KIND, key, value: seat });
};

const all = (): Map<string, Seat> => {
  const latest = Moves.follow();
  return new Map(Documents.all(KIND, Held).map(({ key, value }) => [latest(key), value]));
};

const of = (key: string): Seat | undefined => all().get(Moves.latest(key));

const isLead = (role?: Role): boolean => role === "DL" || role === "SL";

const placeOf = ({ slug, task }: TaskFile, role?: Role): Place => {
  const team = Workstreams.isTeam(task) ? slug : task.team;
  const at: Place = {
    ...(task.project ? { project: task.project } : {}),
    ...(Workstreams.isTicket(task) ? { ticket: slug } : {}),
  };
  if (team && !isLead(role)) return { ...at, team };
  return task.domain ? { ...at, domain: task.domain } : at;
};

export const Seating = { all, of, placeOf, sit };

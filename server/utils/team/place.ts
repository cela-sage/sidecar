import { Refusal } from "../../../lib/refusal.ts";
import type { CareerEvent, Seat } from "../../../shared/types/conversation/status.ts";
import type { Role, TaskFile } from "../../../shared/types/workstream/state.ts";
import { QaSeat } from "../../../shared/utils/qa.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Domains } from "../project/domain.ts";
import { TaskFiles } from "../workstream/file.ts";
import { People } from "../person/people.ts";
import { Roles } from "../conversation/process/role.ts";
import { Seating } from "./seating.ts";

export interface Where {
  team?: string;
  domain?: string;
  ticket?: string;
}

export interface Placing {
  where: TaskFile;
  agent?: string;
}

const PLACES = "--team <slug>, --domain <project>-<domain> or --ticket <slug>";

const workstreamOf = ({ team, domain, ticket }: Where): TaskFile => {
  const given = [team, domain, ticket].filter(Boolean);
  if (given.length !== 1) throw new Refusal(`a seat takes one place: ${PLACES}`, 2);
  if (domain) return Domains.bySlug(domain);
  const file = TaskFiles.open(team ?? ticket ?? "");
  if (team && !Workstreams.isTeam(file.task)) throw new Refusal(`${file.slug} is not a team, so pass --ticket`, 2);
  if (ticket && !Workstreams.isTicket(file.task)) throw new Refusal(`${file.slug} is not a ticket`, 2);
  return file;
};

const isTicketOf = ({ task }: TaskFile, field: "domain" | "team"): boolean =>
  Workstreams.isTicket(task) && !!task[field];

const FITS: Record<Role, (where: TaskFile) => boolean> = {
  EA: () => false,
  PL: () => false,
  OA: () => false,
  DL: ({ task }) => Workstreams.isDomain(task),
  SL: (where) => Workstreams.isDomain(where.task) || isTicketOf(where, "domain"),
  AL: ({ task }) => Workstreams.isTeam(task),
  IC: (where) => Workstreams.isTeam(where.task) || isTicketOf(where, "team"),
};

const REFUSED: Record<Role, string> = {
  EA: "Chief of Staff starts with your first message to it, so nothing else seats one",
  PL: "a Project Lead starts with your first message to it, so nothing else seats one",
  OA: "a little one is started by Chief of Staff or a Project Lead for one job, with sidecar helper start",
  DL: "a Domain Lead sits on its domain, so it takes --domain <project>-<domain>",
  SL: "a Solution Lead sits on its domain, so it takes --domain <project>-<domain>, or --ticket for one workstream",
  AL: "an Accountable Lead runs its team, so it takes --team <slug>",
  IC: "an Individual Contributor works in a team, so it takes --team <slug>, or --ticket for a ticket a team builds",
};

const builderAt = ({ task }: TaskFile): string | undefined =>
  Workstreams.isTeam(task) || (Workstreams.isTicket(task) && !!task.team) ? Roles.agentOf("IC") : undefined;

const seatOf = ({ where, agent }: Placing): Seat => {
  const bare = agent ? Roles.bareOf(agent) : undefined;
  const isQa = bare === QaSeat.AGENT;
  const role = isQa ? "IC" : Roles.seatOf(bare ?? "");
  if (isQa && !QaSeat.isTeam(where))
    throw new Refusal(`a QA agent tests in its domain's QA team, and ${where.slug} is not one`, 2);
  if (role && !FITS[role](where)) throw new Refusal(`${REFUSED[role]}, and ${where.slug} is not one`, 2);
  const place = Seating.placeOf(where, role);
  if (!place.team && !place.domain) throw new Refusal(`${where.slug} is in no team or domain, so pass ${PLACES}`, 2);
  return { ...filled({ role, agent: bare }), ...place };
};

const PLACE = ["project", "domain", "team", "ticket", "agent"] as const;

const eventOf = (was: Seat, now: Seat): CareerEvent | undefined => {
  if (was.role !== now.role) return "promotion";
  return PLACE.some((field) => was[field] !== now[field]) ? "move" : undefined;
};

export interface Sitting {
  key: string;
  seat: Seat;
}

// A first seat opens the career when the first face mints the person, so only a seat changed from one it held writes a line.
const sit = ({ key, seat }: Sitting): void => {
  const was = Seating.of(key);
  Seating.sit(key, seat);
  const event = was && eventOf(was, seat);
  if (event) People.step({ key, event });
};

export interface Moving extends Where {
  key: string;
  agent?: string;
}

const placed = ({ key, agent, ...given }: Moving): Seat => {
  const where = workstreamOf(given);
  const was = Seating.of(key);
  const held = agent ?? was?.agent ?? (was?.role ? Roles.agentOf(was.role) : builderAt(where));
  return seatOf({ where, ...filled({ agent: held }) });
};

export const Places = { builderAt, placed, seatOf, sit, workstreamOf };

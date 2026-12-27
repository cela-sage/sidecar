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
  AL: ({ task }) => Workstreams.isTeam(task),
  IC: (where) => Workstreams.isTeam(where.task) || isTicketOf(where, "team"),
};

const REFUSED: Record<Role, string> = {
  EA: "Chief of Staff starts with your first message to it, so nothing else seats one",
  PL: "a Project Lead starts with your first message to it, so nothing else seats one",
  OA: "a little one is started by Chief of Staff or a Project Lead for one job, with sidecar helper start",
  DL: "a Domain Lead sits on its domain, so it takes --domain <project>-<domain>",
  AL: "an Accountable Lead runs its team, so it takes --team <slug>",
  IC: "an Individual Contributor works in a team, so it takes --team <slug>, or --ticket for a ticket a team builds",
};

const builderAt = ({ task }: TaskFile): string | undefined =>
  Workstreams.isTeam(task) || (Workstreams.isTicket(task) && !!task.team) ? Roles.agentOf("IC") : undefined;

const seatOf = ({ where, agent }: Placing): Seat => {
  const bare = agent ? Roles.bareOf(agent) : undefined;
  if (bare === QaSeat.AGENT && !QaSeat.isTeam(where))
    throw new Refusal(`a QA agent tests in its domain's QA team, and ${where.slug} is not one`, 2);
  const role = Roles.seatOf(bare ?? "") ?? "IC";
  if (!FITS[role](where)) throw new Refusal(`${REFUSED[role]}, and ${where.slug} is not one`, 2);
  return { role, ...filled({ agent: bare }), ...Seating.placeOf(where, role) };
};

const PLACE = ["project", "domain", "team", "ticket", "agent"] as const;

const eventOf = (was: Seat, now: Seat): CareerEvent | undefined => {
  if (was.role !== now.role) return "promotion";
  return PLACE.some((field) => was[field] !== now[field]) ? "move" : undefined;
};

export interface Sitting {
  key: string;
  was: Seat;
  seat: Seat;
}

const sit = ({ key, was, seat }: Sitting): void => {
  Seating.sit(key, seat);
  const event = eventOf(was, seat);
  if (event) People.step({ key, event });
};

export interface Moving extends Where {
  was: Seat;
  agent?: string;
}

const placed = ({ was, agent, ...given }: Moving): Seat =>
  seatOf({ where: workstreamOf(given), agent: agent ?? was.agent ?? Roles.agentOf(was.role) });

export const Places = { builderAt, placed, seatOf, sit, workstreamOf };

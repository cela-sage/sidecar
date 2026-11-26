import type { DismissKind } from "../../../../shared/types/asks.ts";
import type { LiveSession } from "../../../../shared/types/session.ts";
import type { Role, TaskFile, Who } from "../../../../shared/types/task.ts";
import { DomainSeats } from "../../../../shared/utils/domain-seats.ts";
import type { RoleTitle } from "../../../../shared/utils/titles.ts";
import { Domains } from "../domains.ts";
import { Teams } from "../teams.ts";

export interface DismissSeat {
  who: Who;
  key?: string;
  from?: string;
  title?: RoleTitle;
  project?: string;
}

interface Aim {
  label: string;
  project?: string;
}

export type Dismissable =
  | (Aim & { kind: "team"; file: TaskFile })
  | (Aim & { kind: "domain"; file: TaskFile })
  | (Aim & { kind: "agent"; session: LiveSession; seat: DismissSeat });

export type DismissableOf<K extends DismissKind> = Extract<Dismissable, { kind: K }>;
type Check<K extends DismissKind> = (caller: DismissSeat, target: DismissableOf<K>) => string | undefined;
type Row = { [K in DismissKind]: Check<K> };

const SEAT_WORDS: Record<Role, string> = {
  EA: "the Assistant",
  DL: "a Domain Lead",
  SL: "a Solution Lead",
  AL: "an Accountable Lead",
  IC: "an Individual Contributor",
};
const DL_TEAMS = "a Domain Lead dismisses only the teams of its own domain";
const DL_AGENTS =
  "a Domain Lead removes only the Accountable Leads, Individual Contributors and Solution Lead seated in its own domain";
const AL_AGENTS = "an Accountable Lead dismisses only the Individual Contributors of its own team";
const RESPAWNS = "only a Domain Lead respawns, and only an Individual Contributor seated in its own domain";

const seatWord = (role?: Role): string => (role ? SEAT_WORDS[role] : "a conversation with no role");

const homeOf = ({ title, project }: DismissSeat): string | undefined =>
  title && project ? DomainSeats.homeOf(title, Domains.placesOf(project)) : undefined;

const allowed = (): undefined => undefined;

const never =
  (why: string): (() => string) =>
  () =>
    why;

const nothing = (seat: string): Row => {
  const why = never(
    `${seat} dismisses nothing, since dismissing is the Assistant's, a Domain Lead's or an Accountable Lead's`,
  );
  return { team: why, domain: why, agent: why };
};

const ownDomainTeam: Check<"team"> = (caller, { file }) => {
  const home = homeOf(caller);
  if (!home) return `${DL_TEAMS}, and your title names none of ${caller.project}'s`;
  if (file.task.domain?.toLowerCase() === home) return undefined;
  return `${DL_TEAMS}, and ${file.title} sits in ${file.task.domain}`;
};

const seatedInDomain: Check<"agent"> = (caller, { seat, label }) => {
  const home = homeOf(caller);
  const role = seat.title?.role;
  if (!home) return `${DL_AGENTS}, and your title names none of ${caller.project}'s`;
  if (role !== "AL" && role !== "IC" && role !== "SL") return `${DL_AGENTS}, and ${label} is ${seatWord(role)}`;
  const place = role === "SL" ? homeOf(seat) : Teams.inside(seat.from)?.task.domain?.toLowerCase();
  return place === home ? undefined : `${DL_AGENTS}, and ${label} sits outside it`;
};

const ownTeamContributor: Check<"agent"> = (caller, { seat, label }) => {
  const role = seat.title?.role;
  if (role !== "IC") return `${AL_AGENTS}, and ${label} is ${seatWord(role)}`;
  const team = Teams.inside(caller.from);
  if (team && Teams.inside(seat.from)?.slug === team.slug) return undefined;
  return `${AL_AGENTS}, and ${label} sits outside ${team?.title ?? "it"}`;
};

const respawnOf = (caller: DismissSeat, { session, seat, label }: DismissableOf<"agent">): string | undefined => {
  if (caller.who === "YOU") return undefined;
  if (caller.who !== "DL") return `${RESPAWNS}, and you are ${seatWord(caller.who)}`;
  if (session.key === caller.key) return `${RESPAWNS}, and never itself`;
  const role = seat.title?.role;
  if (role === "EA") return `${RESPAWNS}, and never the Assistant`;
  if (role !== "IC") return `${RESPAWNS}, and ${label} is ${seatWord(role)}`;
  const home = homeOf(caller);
  if (!home) return `${RESPAWNS}, and your title names none of ${caller.project}'s domains`;
  const place = Teams.inside(seat.from)?.task.domain;
  return place?.toLowerCase() === home ? undefined : `${RESPAWNS}, and ${label} sits in ${place ?? "no team"}`;
};

const REACH: Record<Who, Row> = {
  YOU: { team: allowed, domain: allowed, agent: allowed },
  EA: { team: allowed, domain: allowed, agent: allowed },
  DL: {
    team: ownDomainTeam,
    domain: never("a Domain Lead never dismisses a domain, which is the Assistant's to do"),
    agent: seatedInDomain,
  },
  AL: {
    team: never(`${AL_AGENTS}, and never a team`),
    domain: never(`${AL_AGENTS}, and never a domain`),
    agent: ownTeamContributor,
  },
  SL: nothing("a Solution Lead"),
  IC: nothing("an Individual Contributor"),
};

interface CheckedOptions<K extends DismissKind> {
  row: Row;
  caller: DismissSeat;
  target: DismissableOf<K>;
}

const checked = <K extends DismissKind>({ row, caller, target }: CheckedOptions<K>): string | undefined =>
  row[target.kind](caller, target);

const of = (caller: DismissSeat, target: Dismissable): string | undefined => {
  if (caller.project && target.project !== caller.project)
    return `${target.label} is on ${target.project ?? "no project"}, and you act inside ${caller.project} only`;
  return checked({ row: REACH[caller.who], caller, target });
};

export const DismissReach = { of, respawnOf };

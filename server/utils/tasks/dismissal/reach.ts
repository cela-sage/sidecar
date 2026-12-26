import type { DismissKind } from "../../../../shared/types/asks.ts";
import type { LiveSession, Seat } from "../../../../shared/types/conversation/status.ts";
import { Seated } from "../../../../shared/utils/seated.ts";
import type { Role, TaskFile, Who } from "../../../../shared/types/workstream/state.ts";
import { Teams } from "../teams.ts";

export interface DismissSeat {
  who: Who;
  key?: string;
  from?: string;
  seat?: Seat;
  project?: string;
}

interface Aim {
  label: string;
  project?: string;
}

export type Dismissable =
  | (Aim & { kind: "team"; file: TaskFile })
  | (Aim & { kind: "domain"; file: TaskFile })
  | (Aim & { kind: "agent"; session: LiveSession; seat: DismissSeat })
  | (Aim & { kind: "project"; key: string });

export type DismissableOf<K extends DismissKind> = Extract<Dismissable, { kind: K }>;
type Check<K extends DismissKind> = (caller: DismissSeat, target: DismissableOf<K>) => string | undefined;
type Row = { [K in DismissKind]: Check<K> };

const SEAT_WORDS: Record<Role, string> = {
  EA: "Chief of Staff",
  PL: "a Project Lead",
  OA: "a little one",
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
const TIERS = "only a Project Lead changes what a conversation runs on";
const EFFORTS = "a lead turns the effort only of an Individual Contributor in its own team or domain";

const seatWord = (role?: Role | "UNSEATED"): string =>
  role && role !== "UNSEATED" ? SEAT_WORDS[role] : "a conversation with no role";

const homeOf = ({ seat }: DismissSeat): string | undefined => Seated.leadDomainOf(seat);

const allowed = (): undefined => undefined;

const never =
  (why: string): (() => string) =>
  () =>
    why;

const PROJECTS = never("only Chief of Staff or its own Project Lead removes a project");

const nothing = (seat: string): Row => {
  const why = never(
    `${seat} dismisses nobody, since dismissing is a Project Lead's, a Domain Lead's or an Accountable Lead's`,
  );
  return { team: why, domain: why, agent: why, project: why };
};

const ownDomainTeam: Check<"team"> = (caller, { file }) => {
  const home = homeOf(caller);
  if (!home) return `${DL_TEAMS}, and your seat is on none of ${caller.project}'s`;
  if (file.task.domain?.toLowerCase() === home) return undefined;
  return `${DL_TEAMS}, and ${file.title} sits in ${file.task.domain}`;
};

const seatedInDomain: Check<"agent"> = (caller, { seat, label }) => {
  const home = homeOf(caller);
  const role = seat.seat?.role;
  if (!home) return `${DL_AGENTS}, and your seat is on none of ${caller.project}'s`;
  if (role !== "AL" && role !== "IC" && role !== "SL") return `${DL_AGENTS}, and ${label} is ${seatWord(role)}`;
  const place = role === "SL" ? homeOf(seat) : Teams.inside(seat.seat)?.task.domain?.toLowerCase();
  return place === home ? undefined : `${DL_AGENTS}, and ${label} sits outside it`;
};

const ownTeamContributor: Check<"agent"> = (caller, { seat, label }) => {
  const role = seat.seat?.role;
  if (role !== "IC") return `${AL_AGENTS}, and ${label} is ${seatWord(role)}`;
  const team = Teams.inside(caller.seat);
  if (team && Teams.inside(seat.seat)?.slug === team.slug) return undefined;
  return `${AL_AGENTS}, and ${label} sits outside ${team?.title ?? "it"}`;
};

const respawnOf = (caller: DismissSeat, { session, seat, label }: DismissableOf<"agent">): string | undefined => {
  if (caller.who === "YOU") return undefined;
  if (caller.who !== "DL") return `${RESPAWNS}, and you are ${seatWord(caller.who)}`;
  if (session.key === caller.key) return `${RESPAWNS}, and never itself`;
  const role = seat.seat?.role;
  if (role === "PL") return `${RESPAWNS}, and never a Project Lead`;
  if (role !== "IC") return `${RESPAWNS}, and ${label} is ${seatWord(role)}`;
  const home = homeOf(caller);
  if (!home) return `${RESPAWNS}, and your seat is on none of ${caller.project}'s domains`;
  const place = Teams.inside(seat.seat)?.task.domain;
  return place?.toLowerCase() === home ? undefined : `${RESPAWNS}, and ${label} sits in ${place ?? "no team"}`;
};

const isLead = ({ who }: DismissSeat): boolean => who === "AL" || who === "DL";

const tierOf = (caller: DismissSeat, { seat, label }: DismissableOf<"agent">): string | undefined => {
  if (caller.who === "YOU" || caller.who === "PL") return undefined;
  if (!isLead(caller)) return `${TIERS}, and you are ${seatWord(caller.who)}`;
  const role = seat.seat?.role;
  if (role !== "IC") return `${EFFORTS}, and ${label} is ${seatWord(role)}`;
  if (Seated.testsOf(seat.seat)) return `${EFFORTS}, and ${label} tests for QA`;
  const team = Teams.inside(seat.seat);
  const home = caller.who === "AL" ? Teams.inside(caller.seat)?.slug : homeOf(caller);
  const place = caller.who === "AL" ? team?.slug : team?.task.domain?.toLowerCase();
  return !!home && place === home ? undefined : `${EFFORTS}, and ${label} sits in ${team?.title ?? "no team"}`;
};

const REACH: Record<Who, Row> = {
  YOU: { team: allowed, domain: allowed, agent: allowed, project: allowed },
  UNSEATED: { team: allowed, domain: allowed, agent: allowed, project: allowed },
  PL: { team: allowed, domain: allowed, agent: allowed, project: allowed },
  EA: { ...nothing("Chief of Staff"), project: allowed },
  DL: {
    team: ownDomainTeam,
    domain: never("a Domain Lead never dismisses a domain, which is a Project Lead's to do"),
    agent: seatedInDomain,
    project: PROJECTS,
  },
  AL: {
    team: never(`${AL_AGENTS}, and never a team`),
    domain: never(`${AL_AGENTS}, and never a domain`),
    agent: ownTeamContributor,
    project: PROJECTS,
  },
  OA: nothing("a little one"),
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

export const DismissReach = { isLead, of, respawnOf, tierOf };

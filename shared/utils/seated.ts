import { orderBy } from "es-toolkit";
import type { LiveSession, Seat } from "../types/conversation/status.ts";
import type { ArtifactTask, Role } from "../types/workstream/state.ts";
import { QaSeat } from "./qa.ts";
import { Workstreams } from "./workstream/name.ts";

export interface NamedWork {
  slug: string;
  task: { id?: string; was?: readonly string[] };
}

export interface DomainOptions {
  project: string;
  domain: string;
  teams: ReadonlyMap<string, string>;
}

const TEAM_ROLES: readonly Role[] = ["AL", "IC"];

const CALLED: Partial<Record<Role, string>> = { EA: "Chief of Staff", OA: "Sprout" };

const namesOf = (work: string | NamedWork): string[] => {
  if (typeof work === "string") return [work.toLowerCase()];
  const { slug, task } = work;
  return [slug, task.id, ...(task.was ?? [])].flatMap((one) => (one ? [one.toLowerCase()] : []));
};

const isCalled = (seat?: Seat): boolean => !!seat?.role && !!CALLED[seat.role];

const isTeamRole = (seat?: Seat): boolean => !!seat?.role && TEAM_ROLES.includes(seat.role);

const worksOn = (seat: Seat | undefined, work: string | NamedWork): boolean => {
  const names = namesOf(work);
  return [seat?.team, seat?.ticket].some((one) => !!one && names.includes(one.toLowerCase()));
};

const leadDomainOf = (seat?: Seat): string | undefined => (seat?.role === "DL" ? seat.domain : undefined);

const domainOf = (seat: Seat | undefined, teams: ReadonlyMap<string, string>): string | undefined =>
  seat?.domain ?? (seat?.team ? teams.get(seat.team.toLowerCase()) : undefined);

const homesOf = (files: readonly { slug: string; task: ArtifactTask }[]): ReadonlyMap<string, string> =>
  new Map(
    files.flatMap(({ slug, task }) =>
      Workstreams.isTeam(task) && task.domain ? [[slug.toLowerCase(), task.domain]] : [],
    ),
  );

const isOnDomain = (seat: Seat | undefined, { project, domain, teams }: DomainOptions): boolean =>
  seat?.project === project && domainOf(seat, teams)?.toLowerCase() === domain.toLowerCase();

const isSameHome = (one: string | undefined, other: string | undefined): boolean =>
  !!one && one.toLowerCase() === other?.toLowerCase();

export interface SeatView {
  seat: Seat;
  other: Seat;
  teams: ReadonlyMap<string, string>;
}

const isOnTeam = ({ other, seat }: SeatView): boolean => isSameHome(seat.team, other.team);

const VIEWS: Record<Role, (view: SeatView) => boolean> = {
  AL: isOnTeam,
  DL: ({ other, seat, teams }) => isSameHome(seat.domain, domainOf(other, teams)),
  EA: () => true,
  IC: isOnTeam,
  OA: () => false,
  PL: () => true,
};

/** What a seat has in view of what others hold: a project, a domain with its teams, or one team. */
const hasInView = (view: SeatView): boolean =>
  (view.seat.role === "EA" || isSameHome(view.seat.project, view.other.project)) && VIEWS[view.seat.role](view);

const isQa = (seat?: Seat): boolean => seat?.agent === QaSeat.AGENT;

const testsOf = (seat?: Seat): string | undefined => (isQa(seat) ? seat?.ticket : undefined);

const tagOf = (role?: Role): Role | undefined => (role && CALLED[role] ? undefined : role);

const latestFirst = (sessions: readonly LiveSession[]): LiveSession[] =>
  orderBy(sessions, [({ presence }) => presence === "online", ({ lastActive }) => lastActive ?? 0], ["desc", "desc"]);

type Named = Pick<LiveSession, "agent" | "cwd" | "key" | "name" | "seat">;

const nameOf = ({ agent, cwd, key, name, seat }: Named): string =>
  CALLED[seat.role] ?? agent?.name ?? (name || cwd.split("/").findLast(Boolean) || key);

export const Seated = {
  CALLED,
  domainOf,
  hasInView,
  homesOf,
  isCalled,
  isOnDomain,
  isTeamRole,
  latestFirst,
  leadDomainOf,
  nameOf,
  tagOf,
  testsOf,
  worksOn,
};

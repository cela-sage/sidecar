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

const LEADS: readonly Role[] = ["DL", "SL"];
const TEAM_ROLES: readonly Role[] = ["AL", "IC"];

const namesOf = (work: string | NamedWork): string[] => {
  if (typeof work === "string") return [work.toLowerCase()];
  const { slug, task } = work;
  return [slug, task.id, ...(task.was ?? [])].flatMap((one) => (one ? [one.toLowerCase()] : []));
};

const isLead = (seat?: Seat): boolean => !!seat?.role && LEADS.includes(seat.role);

/** Chief of Staff and the little ones that split off it, who share one face and one name. */
const isChief = (seat?: Seat): boolean => seat?.role === "EA" || seat?.role === "OA";

const isTeamRole = (seat?: Seat): boolean => !!seat?.role && TEAM_ROLES.includes(seat.role);

const worksOn = (seat: Seat | undefined, work: string | NamedWork): boolean => {
  const names = namesOf(work);
  return [seat?.team, seat?.ticket].some((one) => !!one && names.includes(one.toLowerCase()));
};

const leadDomainOf = (seat?: Seat): string | undefined => (isLead(seat) ? seat?.domain : undefined);

// A team seat keeps no domain, so it sits on the domain its team names today, which follows a team move.
const domainOf = (seat: Seat | undefined, teams: ReadonlyMap<string, string>): string | undefined =>
  seat?.domain ?? (seat?.team ? teams.get(seat.team.toLowerCase()) : undefined);

/** The domain each team sits on today, by the team's slug in lower case. */
const homesOf = (files: readonly { slug: string; task: ArtifactTask }[]): ReadonlyMap<string, string> =>
  new Map(
    files.flatMap(({ slug, task }) =>
      Workstreams.isTeam(task) && task.domain ? [[slug.toLowerCase(), task.domain]] : [],
    ),
  );

const isOnDomain = (seat: Seat | undefined, { project, domain, teams }: DomainOptions): boolean =>
  seat?.project === project && domainOf(seat, teams)?.toLowerCase() === domain.toLowerCase();

const isQa = (seat?: Seat): boolean => seat?.agent === QaSeat.AGENT;

const testsOf = (seat?: Seat): string | undefined => (isQa(seat) ? seat?.ticket : undefined);

const tagOf = (role?: Role): Role | undefined => (role === "EA" || role === "OA" ? undefined : role);

/** Who answers for a seat that several conversations have held: one that is awake, then the one last at work. */
const latestFirst = (sessions: readonly LiveSession[]): LiveSession[] =>
  orderBy(sessions, [({ presence }) => presence === "online", ({ lastActive }) => lastActive ?? 0], ["desc", "desc"]);

/** What the seats that hold no name of their own are called. */
const CALLED: Partial<Record<Role, string>> = { EA: "Chief of Staff", OA: "Sprout" };

type Named = Pick<LiveSession, "agent" | "cwd" | "key" | "name" | "seat">;

/** Who a conversation is with, as everyone calls them. Its title says what it is about, so it only stands in for a name. */
const nameOf = ({ agent, cwd, key, name, seat }: Named): string =>
  (seat?.role && CALLED[seat.role]) ?? agent?.name ?? (name || cwd.split("/").findLast(Boolean) || key);

export const Seated = {
  CALLED,
  domainOf,
  homesOf,
  isChief,
  isOnDomain,
  isTeamRole,
  latestFirst,
  leadDomainOf,
  nameOf,
  tagOf,
  testsOf,
  worksOn,
};

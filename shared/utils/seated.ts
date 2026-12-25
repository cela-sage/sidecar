import type { Seat } from "../types/conversation/status.ts";
import type { Role } from "../types/workstream/state.ts";
import { QaSeat } from "./qa.ts";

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

const isOnDomain = (seat: Seat | undefined, { project, domain, teams }: DomainOptions): boolean =>
  seat?.project === project && domainOf(seat, teams)?.toLowerCase() === domain.toLowerCase();

const isQa = (seat?: Seat): boolean => seat?.agent === QaSeat.AGENT;

const testsOf = (seat?: Seat): string | undefined => (isQa(seat) ? seat?.ticket : undefined);

const tagOf = (role?: Role): Role | undefined => (role === "EA" || role === "OA" ? undefined : role);

export const Seated = {
  domainOf,
  isChief,
  isLead,
  isOnDomain,
  isQa,
  isTeamRole,
  leadDomainOf,
  tagOf,
  testsOf,
  worksOn,
};

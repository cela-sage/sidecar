import type { Seat } from "../types/session.ts";
import type { Role } from "../types/task.ts";

// A workstream by every name it answers to: its slug, its ticket id and the ids it had before.
export interface NamedWork {
  slug: string;
  task: { id?: string; was?: readonly string[] };
}

const QA_AGENT = "qa";
const LEADS: readonly Role[] = ["DL", "SL"];
const TEAM_ROLES: readonly Role[] = ["AL", "IC"];

const namesOf = (work: string | NamedWork): string[] => {
  if (typeof work === "string") return [work.toLowerCase()];
  const { slug, task } = work;
  return [slug, task.id, ...(task.was ?? [])].flatMap((one) => (one ? [one.toLowerCase()] : []));
};

const isLead = (seat?: Seat): boolean => !!seat?.role && LEADS.includes(seat.role);

const isTeamRole = (seat?: Seat): boolean => !!seat?.role && TEAM_ROLES.includes(seat.role);

// A seat works on a workstream when its team or its ticket is one of the workstream's names.
const worksOn = (seat: Seat | undefined, work: string | NamedWork): boolean => {
  if (!seat) return false;
  const names = namesOf(work);
  return [seat.team, seat.ticket].some((one) => !!one && names.includes(one.toLowerCase()));
};

// The domain a lead sits on. Anyone else works in a team, which names its domain too.
const leadDomainOf = (seat?: Seat): string | undefined => (isLead(seat) ? seat?.domain : undefined);

const isOnDomain = (seat: Seat | undefined, { project, domain }: { project: string; domain: string }): boolean =>
  seat?.project === project && seat.domain === domain.toLowerCase();

const isQa = (seat?: Seat): boolean => seat?.agent === QA_AGENT;

// The ticket a QA agent tests.
const testsOf = (seat?: Seat): string | undefined => (isQa(seat) ? seat?.ticket : undefined);

// The role tag a row shows: the Assistant carries none.
const tagOf = (seat?: Seat): Role | undefined => (seat?.role === "EA" ? undefined : seat?.role);

export const Seated = {
  QA_AGENT,
  isLead,
  isOnDomain,
  isQa,
  isTeamRole,
  leadDomainOf,
  namesOf,
  tagOf,
  testsOf,
  worksOn,
};

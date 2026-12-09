import type { Place } from "../types/session.ts";
import type { ArtifactTask } from "../types/task.ts";
import { Titles, type RoleTitle } from "./titles.ts";
import { Workstreams } from "./workstream.ts";

export interface Workstream {
  slug: string;
  task: ArtifactTask;
}

// Where one seat sits in its project: on a domain, or in a team, which always names its domain when it has one.
export interface Home {
  domain?: string;
  team?: string;
}

// Everything a title can name in one project, by every name it answers to, and the domains that exist.
export interface HomeBook {
  domains: Set<string>;
  teams: Map<string, string | undefined>;
  names: Map<string, Home>;
}

const lower = (word?: string): string | undefined => word?.toLowerCase() || undefined;

const wordOf = ({ task }: Workstream): string | undefined => lower(task.domain);

const namesOf = ({ slug, task }: Workstream): string[] =>
  [slug, task.id, ...(task.was ?? [])].flatMap((one) => (one ? [one.toLowerCase()] : []));

// A name is kept by the first thing that claims it, and domains claim first, then teams, then tickets.
// A ticket seats its agents in its team, and while it has none, on its domain.
const bookOf = (project: string, all: Workstream[]): HomeBook => {
  const theirs = all.filter((one) => one.task.project === project);
  const domains = theirs.filter((one) => Workstreams.isDomain(one.task));
  const teams = theirs.filter((one) => Workstreams.isPermanent(one.task));
  const tickets = theirs.filter((one) => Workstreams.isTicket(one.task));
  const book: HomeBook = {
    domains: new Set(domains.flatMap((one) => wordOf(one) ?? [])),
    teams: new Map(teams.map((one) => [one.slug.toLowerCase(), wordOf(one)])),
    names: new Map(),
  };
  const claim = (one: Workstream, home: Home): void => {
    for (const name of namesOf(one)) if (!book.names.has(name)) book.names.set(name, home);
  };
  for (const one of domains) {
    const word = wordOf(one);
    if (word && !book.names.has(word)) book.names.set(word, { domain: word });
    claim(one, { domain: word });
  }
  for (const one of teams) claim(one, { domain: wordOf(one), team: one.slug.toLowerCase() });
  for (const one of tickets) {
    const team = one.task.team?.toLowerCase();
    claim(one, team && book.teams.has(team) ? { domain: book.teams.get(team), team } : { domain: wordOf(one) });
  }
  return book;
};

const isLead = ({ role }: RoleTitle): boolean => role === "DL" || role === "SL";

// The title rule names the work right after the role, or by a ticket before it, so those are read in that order.
const spokenOf = (title: RoleTitle): string[] => {
  const at = title.role ? title.words.indexOf(title.role) : -1;
  if (at < 0) return [];
  const after = Titles.wordAfterRole(title);
  const before = title.words.slice(0, at).map((word) => word.toLowerCase());
  return [...(after ? [after] : []), ...before.toReversed()];
};

interface Placing {
  title: RoleTitle;
  home: Home;
  book: HomeBook;
}

const placed = ({ title, home, book }: Placing): Home | undefined => {
  const domain = home.domain && book.domains.has(home.domain) ? home.domain : undefined;
  if (isLead(title)) return domain ? { domain } : undefined;
  if (home.team) return { ...(domain ? { domain } : {}), team: home.team };
  return domain ? { domain } : undefined;
};

// A lead sits on a domain, and anyone else in a team, or on the domain while their ticket waits for one.
// A title that names nothing still has a home when the project has a single domain.
const homeOf = (title: RoleTitle, book: HomeBook): Home | undefined => {
  if (!title.role || title.role === "EA") return undefined;
  for (const name of spokenOf(title)) {
    const named = book.names.get(name);
    const home = named && placed({ title, home: named, book });
    if (home) return home;
  }
  const [only, ...more] = book.domains;
  return only && !more.length ? { domain: only } : undefined;
};

// The place a workstream seats its agents in: a domain seats on itself, a team in itself, a ticket in its team.
const placeOf = (one: Workstream): Place => {
  const { slug, task } = one;
  const at = { project: task.project, domain: wordOf(one) };
  if (Workstreams.isDomain(task)) return at;
  if (Workstreams.isPermanent(task)) return { ...at, team: slug.toLowerCase() };
  return { ...at, team: lower(task.team), ticket: slug };
};

export const Homes = { bookOf, homeOf, placeOf };

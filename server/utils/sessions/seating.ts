import z from "zod";
import { Projects } from "../../../lib/sidecar/projects.ts";
import type { LiveSession, Seat } from "../../../shared/types/session.ts";
import { Role } from "../../../shared/types/task.ts";
import { Homes, type Workstream } from "../../../shared/utils/homes.ts";
import { QaTitles } from "../../../shared/utils/qa.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Documents, type Kept } from "../../db/documents.ts";
import { Moves } from "./moves.ts";

const KIND = "seat";
const MIGRATED = "seat-migration";
const FROM_TITLES = "titles";

const Held = z.object({
  role: z.enum(Role).optional(),
  project: z.string().optional(),
  domain: z.string().optional(),
  team: z.string().optional(),
  ticket: z.string().optional(),
  agent: z.string().optional(),
  by: z.string(),
});
const Migrated = z.object({ seated: z.number() });

// Only what was given is kept, so a seat with no team reads the same however it was written.
const tidy = ({ role, project, domain, team, ticket, agent, by }: Seat): Seat => ({
  ...(role ? { role } : {}),
  ...(project ? { project } : {}),
  ...(domain ? { domain } : {}),
  ...(team ? { team } : {}),
  ...(ticket ? { ticket } : {}),
  ...(agent ? { agent } : {}),
  by,
});

const sit = (key: string, seat: Seat): void => Documents.put({ kind: KIND, key, value: tidy(seat) });

const drop = (key: string): void => void Documents.drop(KIND, key);

// Every seat under the key its conversation answers to now, so a seat follows a clear, a rewind or a respawn.
// A seat written later wins, which is how a conversation moved to another team keeps only its new place.
const all = (): Map<string, Seat> => {
  const latest = Moves.follower();
  const found = new Map<string, Kept<Seat>>();
  for (const one of Documents.all(KIND, Held)) {
    const key = latest(one.key);
    const had = found.get(key);
    if (!had || had.at <= one.at) found.set(key, one);
  }
  return new Map([...found].map(([key, { value }]) => [key, value]));
};

const of = (key: string): Seat | undefined => all().get(Moves.latest(key));

export interface Backfill {
  sessions: LiveSession[];
  spawned: Map<string, string>;
  workstreams: Workstream[];
}

export interface Titled {
  name: string;
  by: string;
  workstreams: Workstream[];
}

// The seat an old title spelled out, read the way the title rule wrote it, for conversations started before seats were kept.
const fromTitle = ({ name, by, workstreams }: Titled): Seat | undefined => {
  const title = Titles.parse(name);
  const project = title && Projects.byToken(title.token);
  if (!title || !project) return undefined;
  const { role } = title;
  const ticket = QaTitles.slugOf(name);
  const home = role ? Homes.homeOf(title, Homes.bookOf(project.key, workstreams)) : undefined;
  return {
    ...(role ? { role } : {}),
    project: project.key,
    ...home,
    ...(ticket ? { ticket, agent: QaTitles.AGENT } : {}),
    by,
  };
};

// Runs once: every conversation the sidecar started, or that a title seated in a role, gets the seat its title names.
const backfill = ({ sessions, spawned, workstreams }: Backfill): number => {
  if (Documents.get({ kind: MIGRATED, key: FROM_TITLES, schema: Migrated })) return 0;
  const latest = Moves.follower();
  const started = new Map([...spawned].map(([key, by]) => [latest(key), by]));
  const seated = all();
  let count = 0;
  for (const { key, name } of sessions) {
    if (seated.has(key) || !name) continue;
    if (!started.has(key) && !Titles.parse(name)?.role) continue;
    const seat = fromTitle({ name, by: started.get(key) ?? "YOU", workstreams });
    if (!seat) continue;
    sit(key, seat);
    count++;
  }
  Documents.put({ kind: MIGRATED, key: FROM_TITLES, value: { seated: count } });
  return count;
};

export const Seating = { all, backfill, drop, fromTitle, of, sit };

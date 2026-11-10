import type { ChannelMember, RemovedMember } from "../../../shared/types/channel.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import type { Role } from "../../../shared/types/task.ts";
import { Titles, type RoleTitle } from "../../../shared/utils/titles.ts";
import { Faces } from "../sessions/faces.ts";
import type { DomainRoom } from "../tasks/domains.ts";
import type { Folded } from "./fold.ts";

export interface Candidate {
  session: LiveSession;
  role: Role;
}

interface DeriveInput {
  sessions: LiveSession[];
  slug: string;
  token?: string;
  isTeam?: boolean;
  room?: DomainRoom;
}

const ORDER: Role[] = ["DL", "AL", "SL", "IC", "EA"];

const sameWord = (a = "", b = ""): boolean => a.toLowerCase() === b.toLowerCase();

const rank = (role: Role): number => ORDER.indexOf(role);

const isProjectLead = (title: RoleTitle, token?: string): boolean =>
  title.role === "DL" && !!token && sameWord(title.token, token);

// A Domain Lead whose title names no domain of the project leads all of them, which is how a small project starts.
const joinsDomain = (title: RoleTitle, token: string | undefined, { word, teams, words }: DomainRoom): boolean => {
  const named = Titles.wordAfterRole(title) ?? "";
  if (isProjectLead(title, token)) return named === word || !words.includes(named);
  if (title.role !== "SL" && title.role !== "AL") return false;
  return named === word || teams.some((team) => Titles.belongsTo(title, team));
};

const joinsWorkstream = (title: RoleTitle, { slug, token, isTeam }: DeriveInput): boolean => {
  if (Titles.isSlugged(title.role) && Titles.belongsTo(title, slug)) return true;
  return !isTeam && isProjectLead(title, token);
};

const derive = (input: DeriveInput): Candidate[] =>
  input.sessions.flatMap((session) => {
    if (session.archived && session.presence !== "online") return [];
    const title = session.name ? Titles.parse(session.name) : undefined;
    if (!title?.role) return [];
    const isIn = input.room ? joinsDomain(title, input.token, input.room) : joinsWorkstream(title, input);
    return isIn ? [{ session, role: title.role }] : [];
  });

// Whoever joined stays a member, offline or retitled, until its conversation is removed and no session is left.
const of = (folded: Folded, sessions: LiveSession[]): ChannelMember[] => {
  const byKey = new Map(sessions.map((one) => [one.key, one]));
  return [...folded.joined.values()]
    .flatMap(({ key, title, role, at }): ChannelMember[] => {
      const session = byKey.get(key);
      if (!session) return [];
      const now = session.name ? Titles.parse(session.name)?.role : undefined;
      return [
        {
          key,
          role: now ?? role,
          title: session.name ?? title,
          presence: session.presence,
          ...(session.status ? { status: session.status } : {}),
          ...(session.agent ? { agent: session.agent } : {}),
          joined: at,
          ...(folded.guests.has(key) ? { guest: true as const } : {}),
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(a.presence === "offline") - Number(b.presence === "offline") ||
        rank(a.role) - rank(b.role) ||
        a.joined.localeCompare(b.joined),
    );
};

const removedOf = (folded: Folded, sessions: LiveSession[]): RemovedMember[] => {
  const known = new Set(sessions.map((one) => one.key));
  const faces = Faces.all();
  return [...folded.joined.values()]
    .filter(({ key }) => !known.has(key))
    .map(({ key, title, role }) => {
      const agent = faces.get(key);
      return { key, role, title, ...(agent ? { agent } : {}) };
    });
};

export const Members = { derive, of, rank, removedOf };

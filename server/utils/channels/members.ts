import type { ChannelMember, RemovedMember } from "../../../shared/types/channel.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import type { Role } from "../../../shared/types/task.ts";
import { DomainSeats } from "../../../shared/utils/domain-seats.ts";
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
  isDomain?: boolean;
  room?: DomainRoom;
}

interface SeatsInput {
  sessions: LiveSession[];
  slug: string;
}

interface LeadsInput {
  sessions: LiveSession[];
  token?: string;
  room: DomainRoom;
}

interface StrayInput {
  folded: Folded;
  sessions: LiveSession[];
  token?: string;
  room?: DomainRoom;
}

const ORDER: Role[] = ["DL", "AL", "SL", "IC", "EA"];
const DOMAIN_SEATS: Role[] = ["DL", "SL", "AL"];
const DOMAIN_LEADS: Role[] = ["DL", "SL"];

const sameWord = (a = "", b = ""): boolean => a.toLowerCase() === b.toLowerCase();

const rank = (role: Role): number => ORDER.indexOf(role);

const isProjectLead = (title: RoleTitle, token?: string): boolean =>
  title.role === "DL" && !!token && sameWord(title.token, token);

export interface MembersRoomOptions {
  title: RoleTitle;
  token?: string;
  room: DomainRoom;
}

const isHome = ({ title, token, room: { word, places } }: MembersRoomOptions): boolean =>
  sameWord(title.token, token) && DomainSeats.homeOf(title, places) === word;

const joinsDomain = ({ title, token, room }: MembersRoomOptions): boolean =>
  !!title.role && DOMAIN_SEATS.includes(title.role) && isHome({ title, token, room });

// A domain's leads answer for all of it, so the org alone seats them in each of its channels, with no invite.
const leadsRoom = ({ title, token, room }: MembersRoomOptions): boolean =>
  !!title.role && DOMAIN_LEADS.includes(title.role) && isHome({ title, token, room });

const joinsWorkstream = (title: RoleTitle, { slug, token, isTeam, room }: DeriveInput): boolean => {
  if (Titles.isSlugged(title.role) && Titles.belongsTo(title, slug)) return true;
  if (room) return leadsRoom({ title, token, room });
  return !isTeam && isProjectLead(title, token);
};

const derive = (input: DeriveInput): Candidate[] =>
  input.sessions.flatMap((session) => {
    if (session.archived && session.presence !== "online") return [];
    const title = session.name ? Titles.parse(session.name) : undefined;
    if (!title?.role) return [];
    const isIn =
      input.isDomain && input.room
        ? joinsDomain({ title, token: input.token, room: input.room })
        : joinsWorkstream(title, input);
    return isIn ? [{ session, role: title.role }] : [];
  });

// A team's seats are the titles that carry its slug, so the domain's leads sit in its channel and hold none of them.
const seats = ({ sessions, slug }: SeatsInput): Candidate[] => derive({ sessions, slug, isTeam: true });

// The domain's leads sit in every channel of it, so their going offline and back is told once, in the domain's own.
const leadsOf = ({ sessions, token, room }: LeadsInput): Set<string> =>
  new Set(
    sessions.flatMap((session) => {
      const title = session.name ? Titles.parse(session.name) : undefined;
      return title && leadsRoom({ title, token, room }) ? [session.key] : [];
    }),
  );

// Joining is sticky, so a member whose title now places it in another domain is walked out rather than kept.
const strays = ({ folded, sessions, token, room }: StrayInput): string[] => {
  if (!room) return [];
  const byKey = new Map(sessions.map((one) => [one.key, one]));
  return [...folded.joined.keys()].filter((key) => {
    const name = byKey.get(key)?.name;
    const title = name ? Titles.parse(name) : undefined;
    return !folded.guests.has(key) && !!title?.role && !isHome({ title, token, room });
  });
};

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

export const Members = { derive, leadsOf, of, rank, removedOf, seats, strays };

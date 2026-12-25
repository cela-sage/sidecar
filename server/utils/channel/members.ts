import type { ChannelMember, RemovedMember } from "../../../shared/types/channel.ts";
import type { LiveSession, Seat } from "../../../shared/types/conversation/status.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Seating } from "../team/seating.ts";
import type { DomainRoom } from "../project/domain.ts";
import type { Folded } from "./fold.ts";

export interface Candidate {
  session: LiveSession;
  role: Role;
}

interface DeriveInput {
  sessions: LiveSession[];
  slug: string;
  project?: string;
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
  project?: string;
  room: DomainRoom;
}

interface StrayInput {
  folded: Folded;
  sessions: LiveSession[];
  project?: string;
  room?: DomainRoom;
}

const ORDER: Role[] = ["DL", "AL", "SL", "IC", "EA", "OA"];
const DOMAIN_SEATS: Role[] = ["DL", "SL", "AL"];
const DOMAIN_LEADS: Role[] = ["DL", "SL"];
const WORKSTREAM_SEATS: Role[] = ["SL", "AL", "IC"];

const rank = (role: Role): number => ORDER.indexOf(role);

const isProjectLead = (seat: Seat, project?: string): boolean =>
  seat.role === "DL" && !!project && seat.project === project;

export interface MembersRoomOptions {
  seat: Seat;
  project?: string;
  room: DomainRoom;
}

const isHome = ({ seat, project, room }: MembersRoomOptions): boolean =>
  !!project && Seated.isOnDomain(seat, { project, domain: room.word, teams: room.teams });

const holds = (seat: Seat, roles: Role[]): boolean => !!seat.role && roles.includes(seat.role);

const joinsDomain = ({ seat, project, room }: MembersRoomOptions): boolean =>
  holds(seat, DOMAIN_SEATS) && isHome({ seat, project, room });

// A domain's leads answer for all of it, so the org alone seats them in each of its channels, with no invite.
const leadsRoom = ({ seat, project, room }: MembersRoomOptions): boolean =>
  holds(seat, DOMAIN_LEADS) && isHome({ seat, project, room });

const joinsWorkstream = (seat: Seat, { slug, project, isTeam, room }: DeriveInput): boolean => {
  if (holds(seat, WORKSTREAM_SEATS) && Seated.worksOn(seat, slug)) return true;
  if (room) return leadsRoom({ seat, project, room });
  return !isTeam && isProjectLead(seat, project);
};

const derive = (input: DeriveInput): Candidate[] =>
  input.sessions.flatMap((session) => {
    if (session.archived && session.presence !== "online") return [];
    const { seat } = session;
    if (!seat?.role) return [];
    const isIn =
      input.isDomain && input.room
        ? joinsDomain({ seat, project: input.project, room: input.room })
        : joinsWorkstream(seat, input);
    return isIn ? [{ session, role: seat.role }] : [];
  });

// A team's seats are the conversations seated in it, so the domain's leads sit in its channel and hold none of them.
const seats = ({ sessions, slug }: SeatsInput): Candidate[] => derive({ sessions, slug, isTeam: true });

// The domain's leads sit in every channel of it, so their going offline and back is told once, in the domain's own.
const leadsOf = ({ sessions, project, room }: LeadsInput): Set<string> =>
  new Set(sessions.flatMap(({ key, seat }) => (seat && leadsRoom({ seat, project, room }) ? [key] : [])));

// Joining is sticky, so a member whose seat moved to another domain is walked out rather than kept.
const strays = ({ folded, sessions, project, room }: StrayInput): string[] => {
  if (!room) return [];
  const byKey = new Map(sessions.map((one) => [one.key, one]));
  return [...folded.joined.keys()].filter((key) => {
    const seat = byKey.get(key)?.seat;
    return !folded.guests.has(key) && !!seat?.role && !isHome({ seat, project, room });
  });
};

// Whoever joined stays a member, offline or retitled, until its conversation is removed and no session is left.
const of = (folded: Folded, sessions: LiveSession[]): ChannelMember[] => {
  const byKey = new Map(sessions.map((one) => [one.key, one]));
  return [...folded.joined.values()]
    .flatMap(({ key, title, role, at }): ChannelMember[] => {
      const session = byKey.get(key);
      if (!session) return [];
      const now = session.seat?.role;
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

const namedIn = (folded: Folded): Set<string> => {
  const keys = new Set(folded.joined.keys());
  for (const post of folded.posts.values()) {
    const { notified, missed, repeated, asleep, outside } = post.reach;
    for (const key of [post.by, ...notified, ...missed, ...repeated, ...asleep, ...outside.map((one) => one.key)])
      keys.add(key);
    for (const one of post.reactions ?? []) for (const key of one.by) keys.add(key);
  }
  for (const dm of folded.dms.values()) for (const key of [dm.from, dm.to]) keys.add(key);
  for (const line of folded.lines) {
    if (line.by) keys.add(line.by);
    if ("key" in line) keys.add(line.key);
    if ("keys" in line) for (const key of line.keys) keys.add(key);
  }
  return keys;
};

// Everyone the channel's record names whose conversation is gone, a member who left before it went included, so an old post keeps its author's name and never shows as a bare key or as a namesake drawn later.
const removedOf = (folded: Folded, sessions: LiveSession[]): RemovedMember[] => {
  const known = new Set([...sessions.map((one) => one.key), "YOU"]);
  const faces = Faces.all();
  const seats = Seating.all();
  return [...namedIn(folded)]
    .filter((key) => !known.has(key))
    .flatMap((key) => {
      const joined = folded.joined.get(key);
      const agent = faces.get(key);
      const role = joined?.role ?? seats.get(key)?.role;
      if (!joined && !agent) return [];
      return [
        {
          key,
          title: joined?.title ?? "",
          ...(role ? { role } : {}),
          ...(agent ? { agent } : {}),
        },
      ];
    });
};

export const Members = { derive, leadsOf, of, rank, removedOf, seats, strays };

import type { ChannelMember, RemovedMember } from "../../../shared/types/channel.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import type { Role } from "../../../shared/types/task.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Faces } from "../sessions/faces.ts";
import type { Folded } from "./fold.ts";

export interface Candidate {
  session: LiveSession;
  role: Role;
}

interface DeriveInput {
  sessions: LiveSession[];
  slug: string;
  token?: string;
}

const ORDER: Role[] = ["DL", "SL", "IC", "EA"];

const sameWord = (a = "", b = ""): boolean => a.toLowerCase() === b.toLowerCase();

const rank = (role: Role): number => ORDER.indexOf(role);

const derive = ({ sessions, slug, token }: DeriveInput): Candidate[] =>
  sessions.flatMap((session) => {
    if (session.archived && session.presence !== "online") return [];
    const title = session.name ? Titles.parse(session.name) : undefined;
    if (!title?.role) return [];
    const isCrew = (title.role === "IC" || title.role === "SL") && Titles.belongsTo(title, slug);
    const isLead = title.role === "DL" && !!token && sameWord(title.token, token);
    return isCrew || isLead ? [{ session, role: title.role }] : [];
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

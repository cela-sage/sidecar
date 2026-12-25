import type { LiveSession } from "../../types/conversation/status.ts";

// Alive first because the design shows only those as tabs; then the conversations `claude agents`
// owns, because the desk opens on those; the rest is history, newest first.
export const sessionOrder = (a: LiveSession, b: LiveSession): number => {
  if (a.presence !== b.presence) return a.presence === "online" ? -1 : 1;
  if (!!a.archived !== !!b.archived) return a.archived ? 1 : -1;
  return (b.lastActive || 0) - (a.lastActive || 0);
};

const gone = (session: LiveSession): LiveSession =>
  session.presence === "online" ? { ...session, presence: "offline", status: undefined } : session;

const isSame = (a: LiveSession, b: LiveSession): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);

export interface SettleOptions {
  current: LiveSession[];
  next: LiveSession[];
  moved: ReadonlySet<string>;
}

// Keyed, so a key is held once, and an answer fetched before a move cannot bring the old key back.
export const settleSessions = ({ current, next, moved }: SettleOptions): LiveSession[] => {
  const held = new Map(current.map((one) => [one.key, one]));
  const settled = [...new Map(next.map((one) => [one.key, one])).values()]
    .filter((one) => !moved.has(one.key))
    .map((one) => {
      const was = held.get(one.key);
      return was && isSame(was, one) ? was : one;
    });
  return settled.length === current.length && settled.every((one, at) => one === current[at]) ? current : settled;
};

export const mergeLive = ({ current, next, moved }: SettleOptions): LiveSession[] => {
  const merged = new Map([...current.map(gone), ...next].map((one) => [one.key, one]));
  return settleSessions({ current, next: [...merged.values()].sort(sessionOrder), moved });
};

export const isOffline = (sessions: LiveSession[], key: string): boolean =>
  sessions.some((one) => one.key === key && one.presence === "offline");

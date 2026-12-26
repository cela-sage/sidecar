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
  /** The keys that moved to another one or were removed. */
  left: ReadonlySet<string>;
}

// Keyed, so a key is held once, and an answer fetched before a key left cannot bring it back.
export const settleSessions = ({ current, next, left }: SettleOptions): LiveSession[] => {
  const held = new Map(current.map((one) => [one.key, one]));
  const settled = [...new Map(next.map((one) => [one.key, one])).values()]
    .filter((one) => !left.has(one.key))
    .map((one) => {
      const was = held.get(one.key);
      return was && isSame(was, one) ? was : one;
    });
  return settled.length === current.length && settled.every((one, at) => one === current[at]) ? current : settled;
};

export interface MergeOptions extends SettleOptions {
  asked: string[];
}

/** Puts the rows that were asked for in the list, where one the server no longer has went offline. */
export const mergeAsked = ({ asked, current, next, left }: MergeOptions): LiveSession[] => {
  const kept = current.map((one) => (asked.includes(one.key) ? gone(one) : one));
  const merged = new Map([...kept, ...next].map((one) => [one.key, one]));
  return settleSessions({ current, next: [...merged.values()].sort(sessionOrder), left });
};

export const isOffline = (sessions: LiveSession[], key: string): boolean =>
  sessions.some((one) => one.key === key && one.presence === "offline");

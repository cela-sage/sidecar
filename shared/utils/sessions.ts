import type { LiveSession } from "../types/session.ts";

// Alive first because the design shows only those as tabs; then the conversations `claude agents`
// owns, because the desk opens on those; the rest is history, newest first.
export const sessionOrder = (a: LiveSession, b: LiveSession): number => {
  if (a.presence !== b.presence) return a.presence === "online" ? -1 : 1;
  if (!!a.archived !== !!b.archived) return a.archived ? 1 : -1;
  return (b.lastActive || 0) - (a.lastActive || 0);
};

const gone = (session: LiveSession): LiveSession =>
  session.presence === "online" ? { ...session, presence: "offline", status: undefined } : session;

const isSame = (a: LiveSession, b: LiveSession): boolean => JSON.stringify(a) === JSON.stringify(b);

// Keyed, so a key can only be held once, and an unchanged row or list stays the same object, so a poll that brings nothing wakes nothing.
export const settleSessions = (current: LiveSession[], next: LiveSession[]): LiveSession[] => {
  const held = new Map(current.map((one) => [one.key, one]));
  const settled = [...new Map(next.map((one) => [one.key, one])).values()].map((one) => {
    const was = held.get(one.key);
    return was && isSame(was, one) ? was : one;
  });
  return settled.length === current.length && settled.every((one, at) => one === current[at]) ? current : settled;
};

export const mergeLive = (current: LiveSession[], fresh: LiveSession[]): LiveSession[] => {
  const merged = new Map([...current.map(gone), ...fresh].map((one) => [one.key, one]));
  return settleSessions(current, [...merged.values()].sort(sessionOrder));
};

export const isOffline = (sessions: LiveSession[], key: string): boolean =>
  sessions.some((one) => one.key === key && one.presence === "offline");

import type { LiveSession } from "../types/session.ts";

// Alive first because the design shows only those as tabs; then the conversations `claude agents`
// owns, because the desk opens on those; the rest is history, newest first.
export const sessionOrder = (a: LiveSession, b: LiveSession): number => {
  if (a.presence !== b.presence) return a.presence === "online" ? -1 : 1;
  if (!!a.archived !== !!b.archived) return a.archived ? 1 : -1;
  return (b.lastActive || 0) - (a.lastActive || 0);
};

export const isOffline = (sessions: LiveSession[], key: string): boolean =>
  sessions.some((one) => one.key === key && one.presence === "offline");

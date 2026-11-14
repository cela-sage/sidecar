import * as Events from "../../db/events.ts";
import type { LoginChanged } from "../../../shared/types/events.ts";

const waiting = new Map<string, number>();

const state = (): LoginChanged => {
  const since = Math.min(...waiting.values());
  return { keys: [...waiting.keys()], ...(waiting.size ? { since } : {}) };
};

const list = (): { key: string; since: number }[] => [...waiting].map(([key, since]) => ({ key, since }));

const publish = (): void => Events.publish({ topic: "login.changed", data: state() });

const need = (key: string): void => {
  if (waiting.has(key)) return;
  waiting.set(key, Date.now());
  publish();
};

const settle = (key: string): void => {
  if (waiting.delete(key)) publish();
};

const clear = (): void => {
  if (!waiting.size) return;
  waiting.clear();
  publish();
};

export const OpenLogins = { clear, list, need, settle, state };

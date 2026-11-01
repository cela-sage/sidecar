import type { Who } from "../../../shared/types/task.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { liveSessions } from "../sessions/index.ts";
import { keyOf } from "../sessions/paths.ts";

export interface Caller {
  who: Who;
  from?: string;
  key?: string;
}

const online = (key?: string): LiveSession[] =>
  liveSessions({ scope: "live", key }).filter((one) => one.presence === "online");

const titleByKey = (key: string): string | undefined => online(key).find((one) => one.key === key)?.name;

const keyByTitle = (title: string): string | undefined => online().find((one) => one.name === title)?.key;

// A conversation whose title carries no role token is the user's own, so what it does lands as his.
const of = (id?: string): Caller => {
  const key = id ? keyOf(id) : undefined;
  const from = key ? titleByKey(key) : undefined;
  const role = from ? Titles.parse(from)?.role : undefined;
  return { who: role ?? "YOU", ...(from ? { from } : {}), ...(key ? { key } : {}) };
};

export const TaskCaller = { keyByTitle, of, titleByKey };

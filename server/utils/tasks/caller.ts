import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Who } from "../../../shared/types/task.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import type { Author } from "../channels/reach.ts";
import { liveSessions } from "../sessions/index.ts";
import { Moves } from "../sessions/moves.ts";
import { keyOf } from "../sessions/paths.ts";
import { runningEntries } from "../sessions/registry.ts";

export interface Caller {
  who: Who;
  from?: string;
  key?: string;
}

const USER: Author = { by: "YOU", who: "YOU" };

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

// A new id has no title until its move lands, so the process acts under the id the server last followed it to.
const heldKey = (key: string): string => {
  const running = runningEntries().find((one) => keyOf(one.id) === key);
  const held = running && Moves.holds().get(running.pid);
  return held ? keyOf(held) : key;
};

// the user is only no session at all or a conversation with no role, so a session nothing knows is refused and never lands as his.
const author = (session: string): Author => {
  if (!session) return USER;
  const key = heldKey(Moves.latest(keyOf(session)));
  const found = liveSessions({ scope: "live", key }).find((one) => one.key === key);
  if (!found) throw new Refusal(`the sidecar knows no conversation ${key}, so it did nothing rather than act as the user`, 2);
  const role = found.name ? Titles.parse(found.name)?.role : undefined;
  return role ? { by: key, who: role } : USER;
};

export const TaskCaller = { author, keyByTitle, of, titleByKey };

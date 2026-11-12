import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Who } from "../../../shared/types/task.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import type { Author } from "../channels/reach.ts";
import { liveSessions } from "../sessions/index.ts";
import { Moves } from "../sessions/moves.ts";
import { keyOf } from "../sessions/paths.ts";
import { runningEntries } from "../sessions/registry.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";

export interface Caller {
  who: Who;
  from?: string;
  key?: string;
}

const OWNER: Author = { by: "YOU", who: "YOU" };

const online = (key?: string): LiveSession[] =>
  liveSessions({ scope: "live", key }).filter((one) => one.presence === "online");

const titleByKey = (key: string): string | undefined => online(key).find((one) => one.key === key)?.name;

const keyByTitle = (title: string): string | undefined => online().find((one) => one.name === title)?.key;

const anyKeyByTitle = (title: string): string | undefined =>
  keyByTitle(title) ?? liveSessions({ scope: "live" }).find((one) => one.name === title)?.key;

// A new id has no title until its move lands, so the process acts under the id the server last followed it to.
const heldKey = (key: string): string => {
  const running = runningEntries().find((one) => keyOf(one.id) === key);
  const held = running && Moves.holds().get(running.pid);
  return held ? keyOf(held) : key;
};

// The user is only no session at all or a conversation with no role, so a session nothing knows is refused and never lands as their.
const of = (session: string): Caller => {
  if (!session) return { who: "YOU" };
  const key = heldKey(Moves.latest(keyOf(session)));
  const found = liveSessions({ scope: "live", key }).find((one) => one.key === key);
  if (!found)
    throw new Refusal(
      `the sidecar knows no conversation ${key}, so it did nothing rather than act as ${SidecarConfig.user()}`,
      2,
    );
  const role = found.name ? Titles.parse(found.name)?.role : undefined;
  return { who: role ?? "YOU", ...(found.name ? { from: found.name } : {}), key };
};

const author = (session: string): Author => {
  const { who, key } = of(session);
  return who === "YOU" || !key ? OWNER : { by: key, who };
};

export const TaskCaller = { anyKeyByTitle, author, keyByTitle, of, titleByKey };

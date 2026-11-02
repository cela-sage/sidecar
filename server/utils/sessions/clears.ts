import { existsSync, renameSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import * as Events from "../../../lib/sidecar/events.ts";
import { ArtifactLists } from "../../../lib/sidecar/lists.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Moved } from "../../../shared/types/session.ts";
import { Channels } from "../channels/index.ts";
import { Faces } from "./faces.ts";
import { deliver } from "./inbox.ts";
import { refreshJobs } from "./jobs.ts";
import { Moves } from "./moves.ts";
import { conversationsHome, keyOf } from "./paths.ts";
import { entryOf, isAlive, sessionIdOf } from "./registry.ts";

export type Cause = "clear" | "undo";

export interface FollowInput {
  key: string;
  cause: Cause;
  within?: number;
}

interface Watch {
  pid: number;
  within: number;
  seen: string[];
  stirred: number;
  isAbandoned: boolean;
}

interface Going {
  watch: Watch;
  move: Promise<Moved>;
}

const POLL_MS = 50;
const STILL_MS = 1000;

const moving = new Map<number, Going>();
const notes = new Map<number, string>();

const witness = ({ pid, seen }: Watch): boolean => {
  const id = sessionIdOf(pid);
  if (!id || id === seen.at(-1)) return false;
  seen.push(id);
  return true;
};

const untilStill = async (watch: Watch): Promise<void> => {
  const { pid, seen, within } = watch;
  for (const until = Date.now() + within; ; await sleep(POLL_MS)) {
    if (watch.isAbandoned) throw new Refusal("its inbox refused the command");
    if (!isAlive(pid)) {
      if (seen.length > 1) return;
      throw new Refusal("its process ended before it switched");
    }
    if (witness(watch)) watch.stirred = Date.now();
    if (seen.length > 1 && Date.now() - watch.stirred >= STILL_MS) return;
    if (seen.length === 1 && Date.now() >= until) throw new Refusal("its process never switched to a new conversation");
  }
};

const followed = async (watch: Watch): Promise<void> => {
  await untilStill(watch);
  await refreshJobs();
  if (witness(watch)) {
    watch.stirred = Date.now();
    await followed(watch);
  }
};

// The mod marks every conversation it sees, and a marker left on an old key would list it as a second row.
const remark = ({ from, to }: Moved): void => {
  const was = join(conversationsHome(), from);
  if (existsSync(was)) renameSync(was, join(conversationsHome(), to));
};

const carry = (seen: string[], cause: Cause): Moved => {
  const [from = "", ...later] = seen.map(keyOf);
  const moved = { from, to: later.at(-1) ?? from };
  Faces.carry(moved);
  let was = from;
  for (const to of later) {
    const hop = { from: was, to };
    ArtifactLists.carry(hop);
    remark(hop);
    Moves.record(hop);
    was = to;
  }
  Channels.moved({ ...moved, kind: cause === "clear" ? "clear" : "unclear" });
  return moved;
};

const run = async (watch: Watch, cause: Cause): Promise<Moved> => {
  const { pid, seen } = watch;
  try {
    await followed(watch);
    return carry(seen, cause);
  } finally {
    Moves.release(pid);
    moving.delete(pid);
  }
};

const told = async (pid: number, { to }: Moved): Promise<void> => {
  const text = notes.get(pid);
  notes.delete(pid);
  if (text) await deliver({ key: to, text: JSON.stringify({ do: "tell", text }), canWake: false });
};

const goingOf = (key: string): Going | undefined =>
  [...moving].find(([pid, { watch }]) => [...watch.seen, sessionIdOf(pid) ?? ""].some((id) => keyOf(id) === key))?.[1];

const going = (key: string): Promise<Moved> | undefined => goingOf(key)?.move;

const abandon = (key: string): void => {
  const one = goingOf(key);
  if (one) one.watch.isAbandoned = true;
};

// Held before the switch, so no reader ever sees the process under a key that has no name, row or channel yet.
const follow = ({ key, cause, within = 120_000 }: FollowInput): Promise<Moved> => {
  const inFlight = going(key);
  if (inFlight) return inFlight;
  const entry = entryOf(key);
  if (!entry) return Promise.reject(new Refusal("no process holds it"));
  const { pid, id } = entry;
  Moves.hold({ pid, id });
  const watch = { pid, within, seen: [id], stirred: Date.now(), isAbandoned: false };
  const move = run(watch, cause).then(async (moved) => {
    Events.publish({ topic: "session.moved", key: moved.to, data: moved });
    await told(pid, moved);
    return moved;
  });
  moving.set(pid, { watch, move });
  return move;
};

const noteOf = (key: string): string | undefined => {
  const face = Faces.all().get(key);
  const slugs = Channels.memberOf(key);
  if (!face) return undefined;
  const title = entryOf(key)?.name;
  const cli = join(Sidecar.root(), "bin", "sidecar");
  const slug = slugs.length === 1 ? slugs[0] : "<slug>";
  const who = [
    `You are still ${face.name}`,
    title ? `titled "${title}"` : "",
    slugs.length ? `a member of ${slugs.map((one) => `#${one}`).join(", ")}` : "",
  ];
  const read = `Before you act on the user's next message, read where your workstream stands with \`${cli} task ${slug}\` and its channel with \`${cli} task ${slug} channel\`.`;
  return [
    "the user cleared this conversation's context from the sidecar, so what you knew before is gone.",
    `${who.filter(Boolean).join(", ")}.`,
    ...(slugs.length ? [read] : []),
  ].join(" ");
};

// Only a mod that reports its clears earns the note, and a hop can be shorter than a poll, so the report witnesses it too.
const report = (key: string): Promise<Moved> => {
  const inFlight = goingOf(key);
  if (inFlight) {
    witness(inFlight.watch);
    inFlight.watch.stirred = Date.now();
  }
  const entry = entryOf(key);
  const note = noteOf(key);
  if (entry && note) notes.set(entry.pid, note);
  return follow({ key, cause: "clear" });
};

export const Clears = { abandon, follow, going, report };

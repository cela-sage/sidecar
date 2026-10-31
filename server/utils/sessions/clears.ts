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

interface Switch {
  pid: number;
  from: string;
  within: number;
}

const POLL_MS = 50;

const moving = new Map<number, Promise<Moved>>();
const notes = new Map<number, string>();

const switched = async ({ pid, from, within }: Switch): Promise<string> => {
  for (const until = Date.now() + within; Date.now() < until; await sleep(POLL_MS)) {
    if (!isAlive(pid)) throw new Refusal("its process ended before it switched");
    const id = sessionIdOf(pid);
    if (id && id !== from) return id;
  }
  throw new Refusal("its process never switched to a new conversation");
};

// The mod marks every conversation it sees, and a marker left on the old key would list it as a second row.
const remark = ({ from, to }: Moved): void => {
  const was = join(conversationsHome(), from);
  if (existsSync(was)) renameSync(was, join(conversationsHome(), to));
};

const carry = (moved: Moved, cause: Cause): void => {
  Faces.carry(moved);
  ArtifactLists.carry(moved);
  remark(moved);
  Channels.moved({ ...moved, kind: cause === "clear" ? "clear" : "unclear" });
  Moves.record(moved);
};

const run = async ({ pid, from, within, cause }: Switch & { cause: Cause }): Promise<Moved> => {
  try {
    const to = await switched({ pid, from, within });
    await refreshJobs();
    const moved = { from: keyOf(from), to: keyOf(to) };
    carry(moved, cause);
    return moved;
  } finally {
    Moves.release(pid);
  }
};

const told = async (pid: number, { to }: Moved): Promise<void> => {
  const text = notes.get(pid);
  notes.delete(pid);
  if (text) await deliver({ key: to, text: JSON.stringify({ do: "tell", text }), canWake: false });
};

// Held before the switch, so no reader ever sees the process under a key that has no name, row or channel yet.
const follow = ({ key, cause, within = 60_000 }: FollowInput): Promise<Moved> => {
  const entry = entryOf(key);
  if (!entry) return Promise.reject(new Refusal("no process holds it"));
  const { pid, id } = entry;
  const going = moving.get(pid);
  if (going) return going;
  Moves.hold({ pid, id });
  const started = run({ pid, from: id, within, cause })
    .then(async (moved) => {
      Events.publish({ topic: "session.moved", key: moved.to, data: moved });
      await told(pid, moved);
      return moved;
    })
    .finally(() => moving.delete(pid));
  moving.set(pid, started);
  return started;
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

// Only a mod that reports its clears can take the note, so the report is what earns the agent one.
const report = (key: string): Promise<Moved> => {
  const entry = entryOf(key);
  const note = noteOf(key);
  if (entry && note) notes.set(entry.pid, note);
  return follow({ key, cause: "clear" });
};

export const Clears = { follow, report };

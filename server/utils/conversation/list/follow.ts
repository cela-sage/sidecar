import { existsSync, renameSync } from "node:fs";
import { join } from "node:path";
import { Pace } from "../../../../lib/pace.ts";
import * as Events from "../../../db/events.ts";
import { ArtifactLists } from "../../../../lib/artifact/list.ts";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { Moved, SessionStatus } from "../../../../shared/types/conversation/status.ts";
import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import type { MoveInput } from "../../channel/crew.ts";
import { Channels } from "../../channel/index.ts";
import { TurnBus } from "../turn/bus.ts";
import { SessionCommands } from "../../command.ts";
import { Faces } from "./avatar.ts";
import { deliver } from "../reach/inbox.ts";
import { refreshJobs } from "./jobs.ts";
import { AgentLog } from "../../log/index.ts";
import { People } from "../../person/people.ts";
import { conversationsHome, keyOf } from "./paths.ts";
import { Moves, type Hold } from "./move.ts";
import { entryOf, runningEntries, sessionIdOf, type RegistryEntry } from "./registry.ts";
import { customTitleOf, retitle, titleBefore } from "./title.ts";
import { forkedFromOf, hasTurn, transcriptOf } from "./transcripts.ts";
import { Processes } from "../../../../lib/processes.ts";

export type Cause = "clear" | "undo" | "move";

export interface FollowInput {
  key: string;
  cause: Cause;
  within?: number;
}

interface Watch {
  pid: number;
  startedAt?: number;
  within: number;
  cause: Cause;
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
const WITHIN_MS = 120_000;

const moving = new Map<number, Going>();
const notes = new Map<number, string>();
const statuses = new Map<number, SessionStatus | undefined>();

const witness = ({ pid, seen }: Watch): boolean => {
  const id = sessionIdOf(pid);
  if (!id || id === seen.at(-1)) return false;
  seen.push(id);
  return true;
};

const untilStill = async (watch: Watch): Promise<void> => {
  const { pid, seen, within } = watch;
  const end = Date.now() + within;
  await Pace.until(
    () => {
      if (watch.isAbandoned) throw new Refusal("its inbox refused the command");
      if (!Processes.isAlive(pid)) {
        if (seen.length > 1) return true;
        throw new Refusal("its process ended before it switched");
      }
      if (witness(watch)) watch.stirred = Date.now();
      if (seen.length > 1 && Date.now() - watch.stirred >= STILL_MS) return true;
      if (seen.length === 1 && Date.now() >= end) throw new Refusal("its process never switched to a new conversation");
      return false;
    },
    { every: POLL_MS },
  );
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

// Read off the transcript, since a move made during a restart reaches the server long after it happened.
const kindOf = ({ to }: Moved, { cause, seen }: Watch): MoveInput["kind"] => {
  if (cause === "undo" || Moves.left().has(to)) return "unclear";
  const ref = transcriptOf(to);
  if (cause === "clear" || !ref || !hasTurn(ref)) return "clear";
  return seen.includes(forkedFromOf(ref) ?? "") ? "branch" : "move";
};

// A conversation with a name of its own is another agent, and a plain one that was already there is another row.
const staysApart = (moved: Moved, watch: Watch): boolean => {
  if (Moves.left().has(moved.to)) return false;
  const faces = Faces.all();
  return faces.has(moved.to) || (!faces.has(moved.from) && kindOf(moved, watch) === "move");
};

interface Carrying extends Pick<MoveInput, "kind" | "by"> {
  hops: Moved[];
  moved: Moved;
}

const carry = ({ hops, moved, kind, by }: Carrying): void => {
  Faces.carry(moved);
  for (const hop of hops) {
    ArtifactLists.carry(hop);
    remark(hop);
    Moves.record(hop);
  }
  if (kind === "respawn" || kind === "clear") People.step({ key: moved.to, event: kind });
  Channels.moved({ ...moved, kind, ...filled({ by }) });
};

const hopsOf = (seen: string[]): Moved[] => {
  const keys = seen.map(keyOf);
  return keys.slice(1).map((to, at) => ({ from: keys[at] ?? "", to }));
};

const moved = ({ from, to, kind, by }: MoveInput): void => {
  const hop = { from, to };
  carry({ hops: [hop], moved: hop, kind, ...filled({ by }) });
  TurnBus.moved(hop);
  Events.publish({ topic: "session.moved", key: to, data: hop });
};

const titleOf = (key: string): string | undefined => {
  const ref = transcriptOf(key);
  return ref && customTitleOf(ref);
};

// Claude Code renames a branch and writes the mover's title over a conversation it resumes, so each title is put back.
const titleAfter = async ({ from, to }: Moved, isApart: boolean): Promise<void> => {
  const was = titleOf(from);
  const ref = transcriptOf(to);
  if (!was || !ref) return;
  const title = isApart ? titleOf(to) === was && titleBefore(ref, was) : Faces.all().has(from) && was;
  if (title && title !== titleOf(to)) await retitle({ key: to, title });
};

const told = async (pid: number, { to }: Moved): Promise<void> => {
  const text = notes.get(pid);
  notes.delete(pid);
  if (text) await deliver({ key: to, text: JSON.stringify({ do: "tell", text }), canWake: false });
};

const run = async (watch: Watch): Promise<Moved> => {
  const { pid, startedAt, seen, cause } = watch;
  try {
    await followed(watch);
    const [from = "", ...later] = seen.map(keyOf);
    const moved = { from, to: later.at(-1) ?? from };
    const isApart = cause !== "undo" && staysApart(moved, watch);
    if (isApart) SessionCommands.carryHeard(moved);
    else carry({ hops: hopsOf(seen), moved, kind: kindOf(moved, watch) });
    TurnBus.moved(moved);
    Moves.hold({ pid, id: seen.at(-1) ?? "", startedAt });
    moving.delete(pid);
    await titleAfter(moved, isApart).catch((error: unknown) =>
      console.error(`[move] ${moved.to} kept the wrong title`, error),
    );
    if (isApart) return moved;
    Events.publish({ topic: "session.moved", key: moved.to, data: moved });
    await told(pid, moved);
    return moved;
  } finally {
    moving.delete(pid);
  }
};

const goingOf = (key: string): Going | undefined =>
  [...moving].find(([pid, { watch }]) => [...watch.seen, sessionIdOf(pid) ?? ""].some((id) => keyOf(id) === key))?.[1];

const going = (key: string): Promise<Moved> | undefined => goingOf(key)?.move;

const abandon = (key: string): void => {
  const one = goingOf(key);
  if (one) one.watch.isAbandoned = true;
};

export interface FollowStartOptions {
  hold: Hold;
  cause: Cause;
  within?: number;
}

const start = ({ hold: { pid, id, startedAt }, cause, within = WITHIN_MS }: FollowStartOptions): Promise<Moved> => {
  Moves.hold({ pid, id, startedAt });
  const now = Date.now();
  const watch = { pid, startedAt, within, cause, seen: [id], stirred: now, isAbandoned: false };
  const move = run(watch);
  moving.set(pid, { watch, move });
  return move;
};

const follow = ({ key, cause, within }: FollowInput): Promise<Moved> => {
  const inFlight = going(key);
  if (inFlight) return inFlight;
  const entry = entryOf(key);
  if (!entry) return Promise.reject(new Refusal("no process holds it"));
  return start({ hold: entry, cause, within });
};

/** Notes what a process says it is doing, and answers whether it came to rest since the last look. */
const cameToRest = ({ pid, status }: RegistryEntry): boolean => {
  const was = statuses.get(pid);
  statuses.set(pid, status);
  return !!was && was !== "idle" && status === "idle";
};

// Each start, move, rest and end of a process shows here first, a crash included and whichever command made it.
const notice = (): void => {
  const running = runningEntries();
  const held = new Map(Moves.holding().map((one) => [one.pid, one]));
  for (const entry of running) {
    const { pid, id, startedAt } = entry;
    const one = held.get(pid);
    const isNew = !one || one.startedAt !== startedAt;
    if (isNew) Moves.hold({ pid, id, startedAt });
    if (cameToRest(entry) || isNew) TurnBus.republish(keyOf(isNew ? id : one.id));
    if (!isNew && one.id !== id && !moving.has(pid))
      void start({ hold: one, cause: "move" }).catch((error: unknown) =>
        console.error(`[move] pid ${pid} kept ${one.id}`, error),
      );
  }
  const pids = new Set(running.map(({ pid }) => pid));
  for (const { id, pid } of held.values()) {
    if (pids.has(pid) || Processes.isAlive(pid)) continue;
    Moves.release(pid);
    statuses.delete(pid);
    AgentLog.gone(keyOf(id));
    TurnBus.republish(keyOf(id));
  }
};

const fresh = (who: string): string => `${who}, so your context is fresh, and your memory holds what you kept.`;

const noteOf = (key: string, opening: string): string | undefined => {
  const face = Faces.all().get(key);
  const slugs = Channels.memberOf(key);
  if (!face) return undefined;
  const title = entryOf(key)?.name;
  const slug = slugs.length === 1 ? slugs[0] : "<slug>";
  const who = [
    `You are still ${face.name}`,
    title ? `titled "${title}"` : "",
    slugs.length ? `a member of ${slugs.map((one) => `#${one}`).join(", ")}` : "",
  ];
  const read = `Before you act on the next message, read where your workstream stands with \`sidecar task ${slug}\`, and its channel with your \`${ChannelTool.READ.NAME}\` tool and \`whole\`.`;
  return [opening, `${who.filter(Boolean).join(", ")}.`, ...(slugs.length ? [read] : [])].join(" ");
};

// Only a mod that reports its clears earns the note, and a hop can be shorter than a poll, so the report witnesses it too.
const report = (key: string): Promise<Moved> => {
  const inFlight = goingOf(key);
  if (inFlight) {
    witness(inFlight.watch);
    inFlight.watch.stirred = Date.now();
  }
  const entry = entryOf(key);
  const note = noteOf(key, fresh(`${SidecarConfig.userAtStart()} cleared this conversation's context from Sidecar`));
  if (entry && note) notes.set(entry.pid, note);
  return follow({ key, cause: "clear" });
};

export const Follows = { abandon, follow, fresh, going, moved, noteOf, notice, report };

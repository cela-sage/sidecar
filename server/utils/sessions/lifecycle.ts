import { setTimeout as sleep } from "node:timers/promises";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Presence, PresenceChange, Moved } from "../../../shared/types/session.ts";
import { TurnBus } from "./busy.ts";
import { Follows, type FollowInput } from "./follows.ts";
import { deliver } from "./inbox.ts";
import { refreshJobs } from "./jobs.ts";
import { Presences } from "./presence.ts";
import { Moves } from "./moves.ts";
import { isKey, keyOf } from "./paths.ts";
import { entryOf } from "./registry.ts";
import { stopSession } from "./removal.ts";
import { transcriptIndex } from "./transcripts.ts";
import { canWake, wake } from "./wake.ts";

export interface Unclear {
  key: string;
  back: string;
}

interface Switching extends FollowInput {
  command: string;
  args?: string;
}

const GONE_DEADLINE_MS = 5000;
const POLL_MS = 100;
const UNDO_WITHIN_MS = 10_000;

const checked = (key: string, from: Presence): void => {
  if (!isKey(key)) throw new Refusal("not a session key");
  if (Presences.ofKey(key) !== from) throw new Refusal(from === "online" ? "already offline" : "already online");
};

const gone = async (key: string): Promise<boolean> => {
  for (const until = Date.now() + GONE_DEADLINE_MS; Date.now() < until; await sleep(POLL_MS)) {
    if (!entryOf(key)) await refreshJobs();
    if (Presences.ofKey(key) === "offline") return true;
  }
  return false;
};

// A stop Claude Code accepted ends in its own time, so a process past the limit is still stopping and the stop was not refused.
const kill = async (given: string): Promise<PresenceChange> => {
  const key = Moves.latest(given);
  checked(key, "online");
  const { refused, killed } = await stopSession(key);
  if (refused) throw new Refusal(refused);
  if (!(await gone(key))) {
    if (killed === false) throw new Refusal("Claude Code did not accept the stop");
    return { key, presence: "online", stopping: true };
  }
  TurnBus.republish(key);
  return { key, presence: "offline" };
};

const resume = async (key: string): Promise<PresenceChange> => {
  checked(key, "offline");
  if (!canWake(Moves.latest(key))) throw new Refusal("no job holds it and it has no conversation to resume");
  if (!(await wake(key))) throw new Refusal("the conversation did not resume");
  return { key, presence: "online" };
};

// A command waits for the turn in flight, so the turn stops first, the way an @name interrupts it.
const switching = async ({ command, args = "", ...follow }: Switching): Promise<Moved> => {
  const { key } = follow;
  const inFlight = Follows.going(key);
  if (inFlight) return inFlight;
  const moving = Follows.follow(follow);
  void moving.catch(() => undefined);
  await deliver({ key, text: JSON.stringify({ do: "stop" }), canWake: false });
  const sent = await deliver({ key, text: JSON.stringify({ do: "command", name: command, args }), canWake: false });
  if (sent.delivered) return moving;
  Follows.abandon(key);
  throw new Refusal("its inbox refused the command");
};

const clear = async (key: string): Promise<Moved> => {
  const live = entryOf(key);
  if (live && keyOf(live.id) !== key) return { from: key, to: keyOf(live.id) };
  checked(key, "online");
  return switching({ key, cause: "clear", command: "clear" });
};

const unclear = async ({ key, back }: Unclear): Promise<Moved> => {
  checked(key, "online");
  const id = transcriptIndex().get(back)?.id;
  if (!id || Moves.latest(back) !== key) throw new Refusal("it was not cleared from that conversation");
  return switching({ key, cause: "undo", within: UNDO_WITHIN_MS, command: "resume", args: id });
};

export const Lifecycle = { clear, kill, resume, unclear };

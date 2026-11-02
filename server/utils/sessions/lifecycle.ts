import { setTimeout as sleep } from "node:timers/promises";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Presence, PresenceChange, Moved } from "../../../shared/types/session.ts";
import { TurnBus } from "./busy.ts";
import { Clears, type FollowInput } from "./clears.ts";
import { deliver } from "./inbox.ts";
import { refreshJobs } from "./jobs.ts";
import { Presences } from "./presence.ts";
import { Moves } from "./moves.ts";
import { isKey, keyOf } from "./paths.ts";
import { entryOf } from "./registry.ts";
import { stopSession } from "./removal.ts";
import { transcriptIndex } from "./transcripts.ts";
import { hasConversation, wake } from "./wake.ts";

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
    if (Presences.ofKey(key) === "offline") return true;
  }
  return false;
};

const kill = async (key: string): Promise<PresenceChange> => {
  checked(key, "online");
  const { refused } = await stopSession(key);
  if (refused) throw new Refusal(refused);
  await refreshJobs();
  if (!(await gone(key))) throw new Refusal("the process is still running");
  TurnBus.republish(key);
  return { key, presence: "offline" };
};

const resume = async (key: string): Promise<PresenceChange> => {
  checked(key, "offline");
  if (!hasConversation(Moves.latest(key))) throw new Refusal("it has no conversation to resume, only a clear");
  if (!(await wake(key))) throw new Refusal("the conversation did not resume");
  return { key, presence: "online" };
};

// A command waits for the turn in flight, so the turn stops first, the way an @name interrupts it.
const switching = async ({ command, args = "", ...follow }: Switching): Promise<Moved> => {
  const { key } = follow;
  const inFlight = Clears.going(key);
  if (inFlight) return inFlight;
  const moving = Clears.follow(follow);
  await deliver({ key, text: JSON.stringify({ do: "stop" }), canWake: false });
  const sent = await deliver({ key, text: JSON.stringify({ do: "command", name: command, args }), canWake: false });
  if (sent.delivered) return moving;
  Clears.abandon(key);
  void moving.catch(() => undefined);
  throw new Refusal("its inbox refused the command");
};

const clear = async (key: string): Promise<Moved> => {
  const inFlight = Clears.going(key);
  if (inFlight) return inFlight;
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

import { setTimeout as sleep } from "node:timers/promises";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Life, LifeChange, Moved } from "../../../shared/types/session.ts";
import { TurnBus } from "./busy.ts";
import { Clears, type FollowInput } from "./clears.ts";
import { deliver } from "./inbox.ts";
import { refreshJobs } from "./jobs.ts";
import { Lives } from "./life.ts";
import { Moves } from "./moves.ts";
import { isKey } from "./paths.ts";
import { stopSession } from "./removal.ts";
import { transcriptIndex } from "./transcripts.ts";
import { wake } from "./wake.ts";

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

const checked = (key: string, from: Life): void => {
  if (!isKey(key)) throw new Refusal("not a session key");
  if (Lives.ofKey(key) !== from) throw new Refusal(from === "alive" ? "already killed" : "already running");
};

const gone = async (key: string): Promise<boolean> => {
  for (const until = Date.now() + GONE_DEADLINE_MS; Date.now() < until; await sleep(POLL_MS)) {
    if (Lives.ofKey(key) === "killed") return true;
  }
  return false;
};

const kill = async (key: string): Promise<LifeChange> => {
  checked(key, "alive");
  const { refused } = await stopSession(key);
  if (refused) throw new Refusal(refused);
  await refreshJobs();
  if (!(await gone(key))) throw new Refusal("the process is still running");
  TurnBus.lived(key);
  return { key, life: "killed" };
};

const resume = async (key: string): Promise<LifeChange> => {
  checked(key, "killed");
  if (!(await wake(key))) throw new Refusal("the conversation did not resume");
  return { key, life: "alive" };
};

// A command waits for the turn in flight, so the turn stops first, the way an @name interrupts it.
const switching = async ({ command, args = "", ...follow }: Switching): Promise<Moved> => {
  const { key } = follow;
  await deliver({ key, text: JSON.stringify({ do: "stop" }), canWake: false });
  const moving = Clears.follow(follow);
  const sent = await deliver({ key, text: JSON.stringify({ do: "command", name: command, args }), canWake: false });
  if (sent.delivered) return moving;
  void moving.catch(() => undefined);
  throw new Refusal("its inbox refused the command");
};

const clear = async (key: string): Promise<Moved> => {
  checked(key, "alive");
  return switching({ key, cause: "clear", command: "clear" });
};

const unclear = async ({ key, back }: Unclear): Promise<Moved> => {
  checked(key, "alive");
  const id = transcriptIndex().get(back)?.id;
  if (!id || Moves.latest(back) !== key) throw new Refusal("it was not cleared from that conversation");
  return switching({ key, cause: "undo", within: UNDO_WITHIN_MS, command: "resume", args: id });
};

export const Lifecycle = { clear, kill, resume, unclear };

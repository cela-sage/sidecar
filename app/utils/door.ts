import type { SpawnWhere } from "~~/shared/types/conversation/spawn";
import type { BusyTurn } from "~~/shared/utils/conversation/busy";
import type { CommandCall } from "~~/shared/utils/command";

export type DoorStep = "working" | "answered" | "failed";
export type DoorLine = "live" | "queued";

export interface DoorReply {
  text: string;
  turn?: string;
}

export interface DoorTurnsExchange {
  id: string;
  step: DoorStep;
  isQueued?: boolean;
  isFolded?: boolean;
  answer?: DoorReply[];
}

export interface DoorFollower {
  id: string;
  isOurs: boolean;
  isWaiting: boolean;
  said?: DoorReply;
  stated?: DoorReply[];
}

export interface DoorFollowOptions {
  id: string;
  to: string;
  isTaken?: boolean;
}

export interface DoorRunCommandOptions {
  command: CommandCall;
  to?: string;
  where?: SpawnWhere;
}

const statedOf = ({ stated = [], said }: DoorFollower): DoorReply[] => [...stated, ...(said?.text ? [said] : [])];

export interface DoorTurnsHearOptions {
  thread: DoorTurnsExchange[];
  follower: DoorFollower;
  turn: BusyTurn & { id?: string };
}

// Sent mid-turn, a message lands queued, and once handed over it joins the turn already running, which answers the earlier ones with it.
const hear = ({ thread, follower, turn }: DoorTurnsHearOptions): boolean => {
  const at = thread.findIndex((one) => one.id === follower.id);
  const one = thread[at];
  if (!one) return false;
  if (!follower.isOurs && turn.role === "user" && turn.queued) {
    follower.isWaiting = true;
    one.isQueued = true;
    return false;
  }
  if (!follower.isOurs && ((turn.role === "user" && !turn.queued) || (follower.isWaiting && turn.kind === "drop"))) {
    follower.isOurs = true;
    one.isQueued = false;
    for (const earlier of thread.slice(0, at)) {
      if (earlier.step === "working" && !earlier.isQueued) earlier.isFolded = true;
    }
    return false;
  }
  if (!follower.isOurs) return false;
  if (turn.kind === "end") {
    one.step = "answered";
    const answer = statedOf(follower);
    one.answer = one.isFolded || !answer.length ? undefined : answer;
    return true;
  }
  if (turn.kind === "stop") {
    follower.stated = statedOf(follower);
    follower.said = undefined;
    return false;
  }
  if (turn.role === "assistant" && (turn.kind === "narration" || turn.kind === "answer"))
    follower.said = { text: turn.text ?? "", ...(turn.id ? { turn: turn.id } : {}) };
  return false;
};

const linesOf = (thread: DoorTurnsExchange[]): Map<string, DoorLine> => {
  const open = thread.filter((one) => one.step === "working");
  const live = open.findLast((one) => !one.isQueued);
  const lines = new Map<string, DoorLine>();
  for (const one of open) {
    if (one.isQueued) lines.set(one.id, "queued");
    else if (one === live) lines.set(one.id, "live");
  }
  return lines;
};

export const DoorTurns = { hear, linesOf };

import { plural } from "./text.ts";

export type QuitPhase = "open" | "counting" | "asking" | "stopping" | "leaving";

export type QuitEvent =
  "quit" | "none-online" | "some-online" | "keep" | "stop" | "cancel" | "stopped" | "stop-failed" | "unasked";

export interface QuitQuestion {
  message: string;
  detail: string;
  buttons: string[];
  defaultId: number;
  cancelId: number;
}

export interface AskedToQuit {
  /** The agents that are awake, by key. */
  keys: string[];
  /** Set where a stop was tried and these are left, with why where something said so. */
  failed?: { reason?: string };
}

const FLAG = "--quit";
const STAYS = "Agents keep working while Sidecar is closed.";
const ANSWERS = ["keep", "stop", "cancel"] as const;

const MOVES: Record<QuitEvent, Partial<Record<QuitPhase, QuitPhase>>> = {
  quit: { open: "counting" },
  "none-online": { counting: "leaving" },
  "some-online": { counting: "asking" },
  keep: { asking: "leaving" },
  stop: { asking: "stopping" },
  cancel: { asking: "open" },
  stopped: { stopping: "leaving" },
  "stop-failed": { stopping: "asking" },
  unasked: { open: "leaving", counting: "leaving", asking: "leaving", stopping: "leaving" },
};

const next = (from: QuitPhase, event: QuitEvent): QuitPhase => MOVES[event][from] ?? from;

const question = ({ keys, failed }: AskedToQuit): QuitQuestion => {
  const agents = plural(keys.length, "agent");
  const isOne = keys.length === 1;
  const asks = { defaultId: 0, cancelId: 2 };
  if (failed)
    return {
      ...asks,
      message: `${agents} didn't stop`,
      detail: failed.reason ? `${failed.reason}\n\n${STAYS}` : STAYS,
      buttons: ["Quit anyway", "Try again", "Cancel"],
    };
  return {
    ...asks,
    message: `Stop your ${isOne ? "agent" : agents} before you quit?`,
    detail: STAYS,
    buttons: ["Keep running and quit", isOne ? "Stop and quit" : "Stop all and quit", "Cancel"],
  };
};

const answerOf = (response: number): (typeof ANSWERS)[number] => ANSWERS[response] ?? "cancel";

export const Quit = { FLAG, answerOf, next, question };

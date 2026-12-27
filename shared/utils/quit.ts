import type { StillNeeded } from "../types/desktop.ts";
import { does, plural } from "./text.ts";
import { When } from "./when.ts";

export type QuitPhase = "open" | "counting" | "asking" | "stopping" | "closing" | "leaving";

export type QuitEvent =
  "quit" | "unneeded" | "needed" | "keep" | "stop" | "cancel" | "stopped" | "stop-failed" | "closed" | "unasked";

export interface QuitQuestion {
  message: string;
  detail: string;
  buttons: string[];
  defaultId: number;
  cancelId: number;
}

export interface AskedToQuit {
  needed: StillNeeded;
  failed?: { reason?: string };
}

const FLAG = "--quit";
const STAYS = "Agents keep working while Sidecar is closed.";
const ANSWERS = ["keep", "stop", "cancel"] as const;

const MOVES: Record<QuitEvent, Partial<Record<QuitPhase, QuitPhase>>> = {
  quit: { open: "counting" },
  unneeded: { counting: "closing" },
  needed: { counting: "asking" },
  keep: { asking: "leaving" },
  stop: { asking: "stopping" },
  cancel: { asking: "open" },
  stopped: { stopping: "closing" },
  "stop-failed": { stopping: "asking" },
  closed: { closing: "leaving" },
  unasked: { open: "leaving", counting: "leaving", asking: "leaving", stopping: "leaving", closing: "leaving" },
};

const next = (from: QuitPhase, event: QuitEvent): QuitPhase => MOVES[event][from] ?? from;

const isNeeded = ({ awake, commands, resuming }: StillNeeded): boolean => !!(awake.length || commands || resuming);

const waiting = ({ awake, resuming, resumesAt }: StillNeeded): string => {
  const agents = plural(resuming, awake.length ? "more agent" : "agent");
  return `${agents} ${does(resuming, "resumes")} at ${When.coming(resumesAt)} if Sidecar keeps running.`;
};

const besides = (needed: StillNeeded): string[] => [
  ...(needed.resuming ? [waiting(needed)] : []),
  ...(needed.commands
    ? [`${plural(needed.commands, "command")} still ${does(needed.commands, "runs")} in your terminal.`]
    : []),
];

const question = ({ needed, failed }: AskedToQuit): QuitQuestion => {
  const { awake } = needed;
  const agents = plural(awake.length, "agent");
  const isOne = awake.length === 1;
  const asks = { defaultId: 0, cancelId: 2 };
  if (failed)
    return {
      ...asks,
      message: `${agents} didn't stop`,
      detail: failed.reason ? `${failed.reason}\n\n${STAYS}` : STAYS,
      buttons: ["Quit anyway", "Try again", "Cancel"],
    };
  if (!awake.length)
    return {
      ...asks,
      message: "Keep Sidecar running in the background?",
      detail: besides(needed).join(" "),
      buttons: ["Keep running and quit", "Stop and quit", "Cancel"],
    };
  return {
    ...asks,
    message: `Stop your ${isOne ? "agent" : agents} before you quit?`,
    detail: [STAYS, ...besides(needed)].join(" "),
    buttons: ["Keep running and quit", isOne ? "Stop and quit" : "Stop all and quit", "Cancel"],
  };
};

const answerOf = (response: number): (typeof ANSWERS)[number] => ANSWERS[response] ?? "cancel";

export const Quit = { FLAG, answerOf, isNeeded, next, question };

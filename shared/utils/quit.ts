import type { StillNeeded } from "../types/desktop.ts";
import { does, plural } from "./text.ts";
import { When } from "./when.ts";

export type QuitPhase = "open" | "counting" | "asking" | "stopping" | "closing" | "leaving";

export type QuitEvent =
  | "quit"
  | "unneeded"
  | "needed"
  | "keep"
  | "stay"
  | "stop"
  | "cancel"
  | "stopped"
  | "stop-failed"
  | "closed"
  | "unasked";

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
  hasIcon?: boolean;
}

const FLAG = "--quit";
const STAYS = "Agents keep working while Sidecar is closed.";
const ANSWERS = ["keep", "stop", "cancel"] as const;

const MOVES: Record<QuitEvent, Partial<Record<QuitPhase, QuitPhase>>> = {
  quit: { open: "counting" },
  unneeded: { counting: "closing" },
  needed: { counting: "asking" },
  keep: { asking: "leaving" },
  stay: { asking: "open" },
  stop: { asking: "stopping" },
  cancel: { asking: "open" },
  stopped: { stopping: "closing" },
  "stop-failed": { stopping: "asking" },
  closed: { closing: "leaving" },
  unasked: { open: "leaving", counting: "leaving", asking: "leaving", stopping: "leaving", closing: "leaving" },
};

const next = (from: QuitPhase, event: QuitEvent): QuitPhase => MOVES[event][from] ?? from;

const isNeeded = ({ awake, commands, resuming, starting, waiting }: StillNeeded): boolean =>
  !!(awake.length || commands || resuming || starting || waiting);

const resumes = ({ awake, resuming, resumesAt }: StillNeeded): string => {
  const agents = plural(resuming, awake.length ? "more agent" : "agent");
  return `${agents} ${does(resuming, "resumes")} at ${When.coming(resumesAt)} if Sidecar keeps running.`;
};

const starts = ({ starting, startsAt }: StillNeeded): string => {
  const itself = starting === 1 ? "itself" : "themselves";
  const next = startsAt ? ` The next is at ${When.coming(startsAt)}.` : "";
  return `${plural(starting, "job")} ${does(starting, "starts")} by ${itself} only while Sidecar runs.${next}`;
};

const waits = ({ waiting }: StillNeeded): string =>
  `${plural(waiting, "agent")} ${does(waiting, "waits")} for news that only reaches ${waiting === 1 ? "it" : "them"} while Sidecar runs.`;

const besides = (needed: StillNeeded): string[] => [
  ...(needed.resuming ? [resumes(needed)] : []),
  ...(needed.commands
    ? [`${plural(needed.commands, "command")} still ${does(needed.commands, "runs")} in your terminal.`]
    : []),
  ...(needed.starting ? [starts(needed)] : []),
  ...(needed.waiting ? [waits(needed)] : []),
];

const stopOf = ({ awake, commands, resuming }: StillNeeded): string => {
  if (awake.length > 1) return "Stop all and quit";
  return awake.length || commands || resuming ? "Stop and quit" : "Quit";
};

const question = ({ needed, failed, hasIcon }: AskedToQuit): QuitQuestion => {
  const { awake } = needed;
  const agents = plural(awake.length, "agent");
  const asks = { defaultId: 0, cancelId: 2 };
  if (failed)
    return {
      ...asks,
      message: `${agents} didn't stop`,
      detail: failed.reason ? `${failed.reason}\n\n${STAYS}` : STAYS,
      buttons: ["Quit anyway", "Try again", "Cancel"],
    };
  if (hasIcon)
    return {
      ...asks,
      message: "Keep Sidecar running in the menu bar?",
      detail: [...(awake.length ? ["Your agents keep working there."] : []), ...besides(needed)].join(" "),
      buttons: ["Keep running", stopOf(needed), "Cancel"],
    };
  return {
    ...asks,
    message: awake.length
      ? `Stop your ${awake.length === 1 ? "agent" : agents} before you quit?`
      : "Keep Sidecar running in the background?",
    detail: [...(awake.length ? [STAYS] : []), ...besides(needed)].join(" "),
    buttons: ["Keep running and quit", stopOf(needed), "Cancel"],
  };
};

const answerOf = (response: number): (typeof ANSWERS)[number] => ANSWERS[response] ?? "cancel";

export const Quit = { FLAG, answerOf, isNeeded, next, question };

import { isObject } from "../../lib/text.ts";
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

const FLAG = "--quit";
const REACH =
  "Every background conversation on this Mac goes to sleep, in every project, the Chiefs of Staff and the leads included, and a turn in progress stops where it is. Terminal sessions stay, and an @ or Wake up brings one back.";
const ANSWERS = ["keep", "stop", "cancel"] as const;

const MOVES: Record<QuitEvent, Partial<Record<QuitPhase, QuitPhase>>> = {
  quit: { open: "counting" },
  "none-online": { counting: "leaving" },
  "some-online": { counting: "asking" },
  keep: { asking: "leaving" },
  stop: { asking: "stopping" },
  cancel: { asking: "open" },
  stopped: { stopping: "leaving" },
  "stop-failed": { stopping: "open" },
  unasked: { open: "leaving", counting: "leaving", asking: "leaving", stopping: "leaving" },
};

const next = (from: QuitPhase, event: QuitEvent): QuitPhase => MOVES[event][from] ?? from;

const question = (online: number): QuitQuestion => ({
  message: `Stop ${online === 1 ? "your agent" : `your ${online} agents`} before you quit?`,
  detail: `Agents keep working in the background after Sidecar quits. If you stop them: ${REACH}`,
  buttons: ["Keep running and quit", "Stop all and quit", "Cancel"],
  defaultId: 0,
  cancelId: 2,
});

const answerOf = (response: number): (typeof ANSWERS)[number] => ANSWERS[response] ?? "cancel";

const onlineIn = (body: unknown): number =>
  isObject(body) && "keys" in body && Array.isArray(body.keys) ? body.keys.length : 0;

export const Quit = { FLAG, REACH, answerOf, next, onlineIn, question };

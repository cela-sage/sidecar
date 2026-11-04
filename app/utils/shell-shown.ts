import type { ShellRun } from "~~/shared/types/shell";
import { ShellRow, type ShellOutput } from "~~/shared/utils/shell-row";

export interface ShellShown {
  command?: string;
  id?: string;
  ms?: number;
  isQuiet?: boolean;
  output?: ShellOutput;
}

export interface ShellLine {
  text: string;
  isError: boolean;
}

export type ShellTone = "muted" | "error" | "live";

export interface ShellStatus {
  text: string;
  tone: ShellTone;
}

export interface ShellLook {
  status: ShellStatus;
  lines: ShellLine[];
  tail?: string;
  foot?: string;
}

const GOT = "The model got what printed before you typed, and the exit code.";
const KEPT = `${GOT} The rest is only here, until you reload.`;
const WAITING = "Waiting for the turn to end";
const ENDED = "Ended";
const QUIET = "It printed nothing.";
const HELD = "You typed here, so the rest was held back.";
const FULL = "A full-screen program ran here, so it left no text.";
const RESTARTED = "The sidecar restarted while this ran, so it ended and nothing went to the model.";
const MISSED = "It ended, but the conversation did not take it, so nothing went to the model.";
const STOPPED_FOOT = "It stopped, so no turn starts.";
const NO_TURN_FOOT = "The model reads this at its next turn, because respondToBashCommands is off.";

const spentOf = (ms = 0): string =>
  ms < 60_000 ? `${Math.max(1, Math.round(ms / 1000))} s` : `${Math.round(ms / 60_000)} min`;

const withSpent = (text: string, ms?: number): string => (ms ? `${text} · ${spentOf(ms)}` : text);

const isFromTerminal = ({ exit }: ShellOutput): boolean => typeof exit !== "number";

const isStopped = ({ exit, stderr }: ShellOutput): boolean =>
  exit === ShellRow.STOPPED_EXIT && stderr.includes(ShellRow.INTERRUPTED);

const isHeld = ({ stdout }: ShellOutput): boolean => stdout.endsWith(ShellRow.HELD);

const isFull = ({ stdout }: ShellOutput): boolean => stdout.endsWith(ShellRow.FULL);

const printedOf = (output: ShellOutput): ShellLine[] => {
  const isBad = !!output.exit && !isStopped(output);
  const stdout = output.stdout.replace(ShellRow.HELD, "").replace(ShellRow.FULL, "").trimEnd();
  const stderr = output.stderr.replace(ShellRow.INTERRUPTED, "").trimEnd();
  return [
    ...(stdout ? stdout.split("\n").map((text) => ({ text, isError: isBad })) : []),
    ...(stderr ? stderr.split("\n").map((text) => ({ text, isError: true })) : []),
  ];
};

const outputStatus = (output: ShellOutput, ms?: number): ShellStatus => {
  if (isFromTerminal(output)) return { text: "From the terminal", tone: "muted" };
  if (isStopped(output)) return { text: withSpent("Stopped", ms), tone: "muted" };
  return { text: withSpent(`Exit ${output.exit}`, ms), tone: output.exit ? "error" : "muted" };
};

const footOf = ({ output, isQuiet }: ShellShown): string | undefined => {
  if (!output) return undefined;
  if (isStopped(output)) return STOPPED_FOOT;
  if (isFull(output)) return GOT;
  return isQuiet ? NO_TURN_FOOT : undefined;
};

const tailOf = (output: ShellOutput, lines: ShellLine[]): string | undefined => {
  if (isHeld(output)) return HELD;
  if (isFull(output)) return FULL;
  return lines.length ? undefined : QUIET;
};

const shownLook = (shown: ShellShown): ShellLook => {
  const { output, ms } = shown;
  if (!output) return { status: { text: ENDED, tone: "muted" }, lines: [] };
  const lines = printedOf(output);
  return { status: outputStatus(output, ms), lines, tail: tailOf(output, lines), foot: footOf(shown) };
};

const endedLook = ({ exit = 0, ms }: ShellRun): ShellLook => ({
  status: { text: withSpent(`Exit ${exit}`, ms), tone: exit ? "error" : "muted" },
  lines: [],
});

const runLooks: Record<ShellRun["state"], (run: ShellRun) => ShellLook> = {
  waiting: () => ({ status: { text: WAITING, tone: "live" }, lines: [] }),
  running: () => ({ status: { text: "Running", tone: "live" }, lines: [] }),
  landing: endedLook,
  landed: endedLook,
  missed: () => ({ status: { text: ENDED, tone: "muted" }, lines: [], tail: MISSED }),
  restarted: () => ({ status: { text: ENDED, tone: "muted" }, lines: [], tail: RESTARTED }),
};

const blockStatus = ({ output, ms }: ShellShown): ShellStatus => {
  if (!output) return { text: ENDED, tone: "muted" };
  if (isStopped(output)) return { text: "Stopped", tone: "muted" };
  if (output.exit) return { text: `Exit ${output.exit}`, tone: "error" };
  if (isFromTerminal(output)) return { text: withSpent("Ran", ms), tone: "muted" };
  return { text: withSpent(isHeld(output) || isFull(output) ? "Exit 0" : "Ran", ms), tone: "muted" };
};

const runBlockStatus = (run: ShellRun, startedAgo: number): ShellStatus => {
  if (run.state === "running") return { text: `Running · ${spentOf(startedAgo)}`, tone: "live" };
  return runLooks[run.state](run).status;
};

const outputText = ({ output }: ShellShown): string => (output ? printedOf(output).map(({ text }) => text).join("\n") : "");

export const ShellLooks = {
  KEPT,
  blockStatus,
  isFull,
  isHeld,
  ofRun: (run: ShellRun): ShellLook => runLooks[run.state](run),
  ofShown: shownLook,
  outputText,
  runBlockStatus,
  sizeOf: (size: string): string => size.replace(/^(\d+)(?:\.\d+)?\s*(\w+)$/, "$1 $2"),
};

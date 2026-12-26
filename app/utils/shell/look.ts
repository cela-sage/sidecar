import type { ShellRun, ShellState } from "~~/shared/types/shell";
import { ShellRow, type ShellOutput } from "~~/shared/utils/shell";

/** A command as its rows in the transcript tell it. */
export interface ShellShown {
  command?: string;
  ms?: number;
  output?: ShellOutput;
}

export type ShellTone = "error" | "muted";

export interface ShellLook {
  text: string;
  tone: ShellTone;
}

export interface ShellLookOf {
  run: ShellRun;
  /** Who gets what it prints. */
  name: string;
  now: number;
}

interface Ended {
  exit: number;
  ms?: number;
  /** Who has what it printed by now. */
  name?: string;
}

const endedLook = ({ exit, ms, name }: Ended): ShellLook => {
  const took = (word: string, join: string): string => (ms ? `${word} ${join} ${When.elapsed(ms)}` : word);
  if (exit === ShellRow.STOPPED_EXIT) return { text: took("Stopped", "after"), tone: "muted" };
  const got = name ? `, and ${name} has the output` : "";
  return exit
    ? { text: `${took("Failed", "after")}${got}`, tone: "error" }
    : { text: `${took("Done", "in")}${got}`, tone: "muted" };
};

const LOOKS: Record<ShellState, (of: ShellLookOf) => ShellLook> = {
  running: ({ run, now }) => ({ text: `Running for ${When.elapsed(now - run.startedAt)}`, tone: "muted" }),
  landing: ({ run: { exit = 0, ms } }) => endedLook({ exit, ms }),
  landed: ({ run: { exit = 0, ms }, name }) => endedLook({ exit, ms, name }),
  missed: ({ name }) => ({ text: `It ended, but ${name} didn't get the output`, tone: "error" }),
  restarted: () => ({ text: "Sidecar restarted while it ran", tone: "error" }),
};

const ofShown = ({ ms, output }: ShellShown, name: string): ShellLook => {
  if (!output) return { text: "Ended", tone: "muted" };
  const { exit } = output;
  if (typeof exit !== "number") return { text: "Ran in the terminal", tone: "muted" };
  return endedLook({ exit, ms, name });
};

export const ShellLooks = { ofRun: (of: ShellLookOf): ShellLook => LOOKS[of.run.state](of), ofShown };

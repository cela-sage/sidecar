import { ShellRow } from "../../../shared/utils/shell.ts";
import { When } from "../../../shared/utils/when.ts";
import type { ShellEnded } from "./runs.ts";

export interface ShellDone {
  line: string;
  told: string;
}

/** How a command ended, in a line for the user and in full for the agent. */
const of = (command: string, { exit, ms, stdout, ...rest }: ShellEnded): ShellDone => {
  const took = When.elapsed(ms);
  const isStopped = exit === ShellRow.STOPPED_EXIT;
  const ended = exit ? `${isStopped ? "Stopped" : "Failed"} after ${took}` : `Done in ${took}`;
  const last = stdout.trimEnd().split("\n").at(-1)?.trim();
  const code = exit && !isStopped ? `, exit code ${exit}` : "";
  return {
    line: exit ? ended : last || ended,
    told: `Ran \`${command}\`. ${ended}${code}.\n${ShellRow.printedOf({ stdout, ...rest })}`,
  };
};

export const ShellTold = { of };

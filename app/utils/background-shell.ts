import type { TaskEnding, TaskRow } from "~~/shared/types/conversation/background";

const LEADING_CD = /^\s*cd\s+(?:"[^"]*"|'[^']*'|[^\s&;]+)\s*&&\s*/;

const titleOf = (command: string): string => command.replace(LEADING_CD, "").trim() || command.trim();

const idOf = (key: string, command: string): string => `shell:${key}:${command}`;

export interface ShellPin {
  task: string;
  newest: string;
}

/** The running shell of a command, else its latest one. */
const latestOf = (rows: TaskRow[], command: string): TaskRow | undefined => {
  const runs = rows.filter((one) => one.command === command);
  return runs.findLast((one) => one.isRunning) ?? runs.at(-1);
};

export interface NextShellOptions {
  task: TaskRow;
  pin?: ShellPin;
  listed: TaskRow[];
}

/** What a tab shows once its conversation's shells are read again: the run it is pinned to until a newer one starts. */
const nextOf = ({ task, pin, listed }: NextShellOptions): TaskRow => {
  const latest = latestOf(listed, task.command);
  if (!latest) return { ...task, isRunning: false };
  return pin?.newest === latest.id ? (listed.find((one) => one.id === pin.task) ?? task) : latest;
};

const closingOf = (ending: TaskEnding, agent: string): string => {
  if (ending.kind === "exited") return `Process finished with exit code ${ending.code}`;
  return `Process stopped by ${ending.isStopped ? "you" : agent}`;
};

export const AgentShell = { closingOf, idOf, latestOf, nextOf, titleOf };

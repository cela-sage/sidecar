import type { TaskEnding, TaskRow } from "~~/shared/types/background";

const LEADING_CD = /^\s*cd\s+(?:"[^"]*"|'[^']*'|[^\s&;]+)\s*&&\s*/;

const titleOf = (command: string): string => command.replace(LEADING_CD, "").trim() || command.trim();

const idOf = (key: string, command: string): string => `shell:${key}:${command}`;

// The same command from the same conversation is one tab, and its running shell, else its latest, is the one it shows.
const latestOf = (rows: TaskRow[]): TaskRow[] => {
  const byCommand = new Map<string, TaskRow>();
  for (const row of rows) {
    const held = byCommand.get(row.command);
    if (!held?.isRunning || row.isRunning) byCommand.set(row.command, row);
  }
  return [...byCommand.values()];
};

const closingOf = (ending: TaskEnding, agent: string): string => {
  if (ending.kind === "exited") return `Process finished with exit code ${ending.code}`;
  return `Process stopped by ${ending.isStopped ? "you" : agent}`;
};

export const AgentShell = { closingOf, idOf, latestOf, titleOf };

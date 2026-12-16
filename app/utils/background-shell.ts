import type { TaskEnding, TaskRow } from "~~/shared/types/conversation/background";
import type { AgentFace } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { AgentShellOf } from "~/stores/agent-shells";

const FACES = 3;
const TIP_TITLE = 32;

const LEADING_CD = /^\s*cd\s+(?:"[^"]*"|'[^']*'|[^\s&;]+)\s*&&\s*/;

const titleOf = (command: string): string => command.replace(LEADING_CD, "").trim() || command.trim();

const idOf = (key: string, command: string): string => `shell:${key}:${command}`;

export interface ShellPin {
  task: string;
  newest: string;
}

// The same command from the same conversation is one tab, which shows its running shell, else its latest.
// A pin holds an older run until a newer run of the command starts.
const latestOf = (rows: TaskRow[], pinOf: (command: string) => ShellPin | undefined = () => undefined): TaskRow[] => {
  const byCommand = new Map<string, TaskRow>();
  for (const row of rows) {
    const held = byCommand.get(row.command);
    if (!held?.isRunning || row.isRunning) byCommand.set(row.command, row);
  }
  return [...byCommand].map(([command, latest]) => {
    const pin = pinOf(command);
    return (pin?.newest === latest.id ? rows.find((one) => one.id === pin.task) : undefined) ?? latest;
  });
};

const closingOf = (ending: TaskEnding, agent: string): string => {
  if (ending.kind === "exited") return `Process finished with exit code ${ending.code}`;
  return `Process stopped by ${ending.isStopped ? "you" : agent}`;
};

export interface PillTipOptions {
  terminals: number;
  shells: AgentShellOf[];
  project: string;
}

const shortOf = (title: string): string => (title.length > TIP_TITLE ? `${title.slice(0, TIP_TITLE - 1)}…` : title);

const pillTipOf = ({ terminals, shells, project }: PillTipOptions): string => {
  const yours = terminals ? [terminals === 1 ? "Your terminal" : `Your ${terminals} terminals`] : [];
  const theirs = shells.map((one) => `${one.agent}'s ${shortOf(titleOf(one.task.command))}`);
  const list = new Intl.ListFormat("en", { style: "long", type: "conjunction" }).format([...yours, ...theirs]);
  return `${list}. Switching back to ${project} shows them again`;
};

export interface PillFace {
  key: string;
  face: AgentFace;
  role: Role | undefined;
}

const facesOf = (shells: AgentShellOf[]): PillFace[] => {
  const seen = new Map<string, PillFace>();
  for (const { key, face, role } of shells) if (face && !seen.has(key)) seen.set(key, { key, face, role });
  return [...seen.values()].slice(0, FACES);
};

export const AgentShell = { closingOf, facesOf, idOf, latestOf, pillTipOf, titleOf };

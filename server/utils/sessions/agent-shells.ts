import type { TaskOutput, TaskRow } from "../../../shared/types/background.ts";
import { Background } from "./background.ts";
import { TaskOutputFile } from "./task-output.ts";

export interface AgentShellsOutputOptions {
  key: string;
  id: string;
  from: number;
}

const shellsOf = (keys: string[]): Record<string, TaskRow[]> =>
  Object.fromEntries(keys.map((key) => [key, Background.tasksOf(key)] as const).filter(([, rows]) => rows.length));

const outputOf = ({ key, id, from }: AgentShellsOutputOptions): TaskOutput | undefined => {
  const row = Background.tasksOf(key).find((one) => one.id === id);
  if (!row) return undefined;
  return TaskOutputFile.read({ key, id, from, isRunning: row.isRunning, isStopped: row.isStopped });
};

export const AgentShells = { outputOf, shellsOf };

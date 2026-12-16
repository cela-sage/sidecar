import type { TaskOutput, TaskRow } from "../../../../shared/types/conversation/background.ts";
import { Background } from "./background.ts";
import { isKey } from "../list/paths.ts";
import { TaskOutputFile } from "./task-output.ts";
import { transcriptIndex } from "../list/transcripts.ts";

export interface AgentShellsOutputOptions {
  key: string;
  id: string;
  from: number;
}

const SAFE_ID = /^[\w-]+$/;

const shellsOf = (keys: string[]): Record<string, TaskRow[]> => {
  const index = transcriptIndex();
  return Object.fromEntries(
    keys.map((key) => [key, Background.tasksOf(key, { index })] as const).filter(([, rows]) => rows.length),
  );
};

// Claude Code drops a shell from the job's fan once the agent is told it ended, and its output file stays.
const outputOf = ({ key, id, from }: AgentShellsOutputOptions): TaskOutput | undefined => {
  if (!isKey(key) || !SAFE_ID.test(id)) return undefined;
  const row = Background.tasksOf(key).find((one) => one.id === id);
  return TaskOutputFile.read({ key, id, from, isRunning: !!row?.isRunning, isStopped: Background.isStopped(key, id) });
};

export const AgentShells = { outputOf, shellsOf };

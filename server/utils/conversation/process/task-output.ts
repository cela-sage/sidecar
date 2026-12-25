import { closeSync, openSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { isFile, listDir } from "../../../../lib/file.ts";
import { Json } from "../../../../lib/json.ts";
import { Processes } from "../../../../lib/processes.ts";
import type { TaskEnding, TaskOutput } from "../../../../shared/types/conversation/background.ts";
import { cwdOf } from "../../file/tree.ts";
import { jobStateOfKey } from "../list/jobs.ts";
import { folderSlug, tasksHome } from "../list/paths.ts";

const TAIL_BYTES = 256 * 1024;
const ENDING = /\[(?:exited with code (-?\d+)|killed)\]\n$/;

export interface TaskOutputReadOptions {
  key: string;
  id: string;
  from: number;
  isRunning: boolean;
  isStopped: boolean;
}

// A clear moves the job to a new session id, and the shell's file stays under the session that started it.
const fileOf = (key: string, id: string): string | undefined => {
  const state = jobStateOfKey(key);
  const folder = join(tasksHome(), folderSlug(cwdOf(key) ?? homedir()));
  const sessions = [Json.text(state?.resumeSessionId), Json.text(state?.sessionId), ...listDir(folder)];
  return sessions.flatMap((one) => (one ? [join(folder, one, "tasks", `${id}.output`)] : [])).find(isFile);
};

const endingOf = (match: RegExpExecArray, isStopped: boolean): TaskEnding =>
  match[1] ? { kind: "exited", code: Number(match[1]) } : { kind: "killed", isStopped };

// A running shell holds back its unfinished last line, so a multibyte character is never cut between two reads.
const read = ({ key, id, from, isRunning, isStopped }: TaskOutputReadOptions): TaskOutput | undefined => {
  const path = fileOf(key, id);
  if (!path) return undefined;
  const { size } = statSync(path);
  const start = Math.min(size, Math.max(from, size - TAIL_BYTES));
  const bytes = Buffer.alloc(size - start);
  const fd = openSync(path, "r");
  try {
    readSync(fd, bytes, 0, bytes.length, start);
  } finally {
    closeSync(fd);
  }
  const begin = start > from ? bytes.indexOf("\n") + 1 : 0;
  const end = isRunning ? Math.max(begin, bytes.lastIndexOf("\n") + 1) : bytes.length;
  const text = bytes.subarray(begin, end).toString("utf8");
  const match = ENDING.exec(text);
  return {
    text: match ? text.slice(0, match.index).replace(/\n+$/, "\n") : text,
    size: start + end,
    ...(match ? { ending: endingOf(match, isStopped) } : {}),
  };
};

/** Whether a program still writes to it, since a shell that a stop cut short is never marked as done. */
const isHeld = async (key: string, id: string): Promise<boolean> => {
  const path = fileOf(key, id);
  return !!path && !!(await Processes.holdersOf(path)).length;
};

export const TaskOutputFile = { isHeld, read };

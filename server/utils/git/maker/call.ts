import { setImmediate as breathe } from "node:timers/promises";
import { omit } from "es-toolkit";
import { Env } from "../../../../lib/env.ts";
import { Json } from "../../../../lib/json.ts";
import { Blocks } from "../../conversation/row/blocks.ts";
import { ReadOn, type Row } from "../../conversation/row/read-on.ts";

export interface CommitCall {
  command: string;
  cwd: string;
  from: number;
  isBackground: boolean;
  printed: string;
  to: number;
}

export interface CallsRead {
  calls: CommitCall[];
  end: number;
}

interface Waiting extends Omit<CommitCall, "printed" | "to"> {
  at: number;
}

const COMMITS = /\bgit\b[^\n]*\b(?:am|cherry-pick|commit|merge|pull|rebase|revert)\b/;
const BREATHE_BYTES = 1024 * 1024;

const askedIn = ({ at, text }: Row): [string, Waiting][] => {
  const entry = text.includes("git") && text.includes('"tool_use"') ? Json.recordOf(text) : undefined;
  const from = Json.at(entry?.timestamp);
  const cwd = Json.text(entry?.cwd);
  if (!entry || !from || !cwd) return [];
  return Blocks.of(entry).flatMap(({ id, input, name, type }): [string, Waiting][] => {
    const asked = name === "Bash" && type === "tool_use" ? Json.record(input) : undefined;
    const command = Json.text(asked?.command);
    if (!command || typeof id !== "string" || !COMMITS.test(command)) return [];
    return [[id, { at, command, cwd, from, isBackground: asked?.run_in_background === true }]];
  });
};

// A command in the background prints nothing here, so it gets as long as any command may run.
const answeredIn = ({ text }: Row, waiting: Map<string, Waiting>): CommitCall[] => {
  const entry = text.includes('"tool_result"') ? Json.recordOf(text) : undefined;
  const at = Json.at(entry?.timestamp);
  if (!entry || !at) return [];
  return Blocks.of(entry).flatMap(({ content, tool_use_id: id }) => {
    const asked = typeof id === "string" ? waiting.get(id) : undefined;
    if (!asked || typeof id !== "string") return [];
    const to = asked.isBackground ? asked.from + Env.specialist.staleMs : at;
    if (to > Date.now()) return [];
    waiting.delete(id);
    return [{ ...omit(asked, ["at"]), printed: Blocks.textOf(content), to }];
  });
};

// A command that still runs has printed nothing yet, so the next read starts before it.
const read = async (path: string, offset: number): Promise<CallsRead> => {
  const waiting = new Map<string, Waiting>();
  const calls: CommitCall[] = [];
  let end = offset;
  let rested = offset;
  for (const row of ReadOn.rows({ path, from: offset })) {
    for (const [id, asked] of askedIn(row)) waiting.set(id, asked);
    if (waiting.size) calls.push(...answeredIn(row, waiting));
    ({ end } = row);
    if (end - rested < BREATHE_BYTES) continue;
    rested = end;
    await breathe();
  }
  const isRunning = ({ from }: Waiting): boolean => Date.now() - from < Env.specialist.staleMs;
  return { calls, end: Math.min(end, ...[...waiting.values()].filter(isRunning).map(({ at }) => at)) };
};

export const CommitCalls = { read };

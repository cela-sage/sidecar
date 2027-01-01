import type { ToolCall } from "@cela/design";
import type { ToolDiff } from "~~/shared/types/conversation/tool";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { ToolName } from "./name.ts";
import type { AimNames } from "./own.ts";

type Look = NonNullable<InstanceType<typeof ToolCall>["$props"]["kind"]>;
export type ToolStatus = NonNullable<InstanceType<typeof ToolCall>["$props"]["status"]>;

export interface ReadFile {
  path: string;
  name: string;
  lines?: [number, number];
}

interface Base {
  key: string;
  look: Look;
  status: ToolStatus;
  label: string;
  target: string;
  duration?: string;
}

export type ToolRow =
  | (Base & { kind: "read"; files: ReadFile[] })
  | (Base & { kind: "edit"; path: string; diff?: ToolDiff })
  | (Base & { kind: "run"; command: string; out?: string })
  | (Base & { kind: "other"; out?: string });

export interface ToolRowsInput {
  turns: ConversationTurn[];
  results: Map<string, ConversationTurn>;
  isBusy: boolean;
  names: AimNames;
}

interface Called {
  turn: ConversationTurn;
  status: ToolStatus;
  key: string;
  names: AimNames;
  result?: ConversationTurn;
}

const VERBS: Partial<Record<string, [doing: string, did: string]>> = {
  Agent: ["Handing off", "Handed off"],
  Edit: ["Editing", "Edited"],
  Glob: ["Searching", "Searched"],
  Grep: ["Searching", "Searched"],
  MultiEdit: ["Editing", "Edited"],
  NotebookEdit: ["Editing", "Edited"],
  Skill: ["Reading up on", "Read up on"],
  Task: ["Handing off", "Handed off"],
  ToolSearch: ["Searching", "Searched"],
  WebFetch: ["Reading", "Read"],
  WebSearch: ["Searching the web", "Searched the web"],
  Write: ["Writing", "Wrote"],
};

const LOOKS: Partial<Record<string, Look>> = {
  Glob: "search",
  Grep: "search",
  ToolSearch: "search",
  WebFetch: "web",
  WebSearch: "web",
};

const nameOf = (path: string): string => path.split("/").filter(Boolean).at(-1) ?? path;
const firstLine = (text: string): string => text.split("\n")[0]?.trim() ?? text;

const statusOf = (result: ConversationTurn | undefined, isBusy: boolean): ToolStatus => {
  if (result) return result.failed ? "error" : "ok";
  return isBusy ? "running" : "stopped";
};

const durationOf = (turn: ConversationTurn, result?: ConversationTurn): { duration?: string } => {
  const seconds = Math.round((result ? result.at - turn.at : 0) / 1000);
  if (seconds < 1) return {};
  if (seconds < 60) return { duration: `${seconds}s` };
  const minutes = Math.round(seconds / 60);
  return { duration: minutes < 60 ? `${minutes}m` : `${Math.round(minutes / 60)}h` };
};

const readOf = ({ call }: ConversationTurn): ReadFile[] => {
  if (call?.kind !== "read") return [];
  const { path, from, to } = call;
  const lines: [number, number] | undefined = from ? [from, to ?? from] : undefined;
  return [{ path, name: nameOf(path), ...filled({ lines }) }];
};

const rowOf = ({ turn, status, key, names, result }: Called): ToolRow => {
  const isLive = status === "running";
  const { call } = turn;
  const base = { key, status, ...durationOf(turn, result) };
  if (call?.kind === "edit") {
    const [doing, did] = VERBS[turn.tool ?? ""] ?? ["Editing", "Edited"];
    const target = turn.arg ?? nameOf(call.path);
    const diff = result?.diff ? { diff: result.diff } : {};
    return { ...base, kind: "edit", look: "edit", label: isLive ? doing : did, target, path: call.path, ...diff };
  }
  const out = result?.out ? { out: result.out } : {};
  if (call?.kind === "run") {
    const target = turn.arg ?? firstLine(call.command);
    return {
      ...base,
      kind: "run",
      look: "run",
      label: isLive ? "Running" : "Ran",
      target,
      command: call.command,
      ...out,
    };
  }
  const { arg = "", tool = "Tool" } = turn;
  const other = { ...base, kind: "other", look: LOOKS[tool] ?? "tool", ...out } as const;
  const called = ToolName.of(turn, names);
  if (called) return { ...other, label: isLive ? called.doing : called.did, target: called.target };
  const [doing, did] = VERBS[tool] ?? [tool, tool];
  return { ...other, label: isLive ? doing : did, target: tool === "ToolSearch" ? "the tools" : arg };
};

const readsOf = (reads: Called[]): ToolRow => {
  const files = reads.flatMap(({ turn }) => readOf(turn));
  const statuses = reads.map((one) => one.status);
  const status = (["running", "error", "ok"] as const).find((one) => statuses.includes(one)) ?? "stopped";
  const verb = status === "running" ? "Reading" : "Read";
  const key = reads[0]?.key ?? "reads";
  const base = { key, kind: "read", look: "read", status, files } as const;
  const [only] = files;
  if (files.length === 1 && only) {
    const lines = only.lines ? `:${only.lines[0]}–${only.lines[1]}` : "";
    return { ...base, label: verb, target: `${only.name}${lines}` };
  }
  return { ...base, label: `${verb} ${files.length} files`, target: files.map((one) => one.name).join(" · ") };
};

// Consecutive reads fold into one row, since a file per row would bury the edit they led to.
const of = ({ turns, results, isBusy, names }: ToolRowsInput): ToolRow[] => {
  const rows: ToolRow[] = [];
  let reads: Called[] = [];
  const flush = (): void => {
    if (reads.length) rows.push(readsOf(reads));
    reads = [];
  };
  for (const [at, turn] of turns.entries()) {
    const result = turn.ref ? results.get(turn.ref) : undefined;
    const key = turn.ref ?? `${turn.at}-${at}`;
    const called: Called = { turn, result, status: statusOf(result, isBusy), key, names };
    if (turn.call?.kind === "read") {
      reads.push(called);
      continue;
    }
    flush();
    rows.push(rowOf(called));
  }
  flush();
  return rows;
};

export const ToolRows = { of };

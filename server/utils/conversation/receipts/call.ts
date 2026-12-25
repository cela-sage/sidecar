import { isAbsolute } from "node:path";
import { Json } from "../../../../lib/json.ts";
import type { ReceiptCommand } from "../../../../shared/types/conversation/receipts.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { removedPaths } from "./removed.ts";

export interface FileEdit {
  old: string;
  new: string;
  all?: boolean;
}

export interface FileTouch {
  path: string;
  kind: "write" | "edit" | "delete";
  by: string;
  at: number;
  prior?: string;
  content?: string;
  edit?: FileEdit;
  created?: boolean;
}

export interface Spawn {
  agent: string;
  description?: string;
}

export type TurnEvent = { at: number; by: string } & (
  | { kind: "read"; path: string }
  | { kind: "ran"; ran: ReceiptCommand }
  | { kind: "touch"; touch: FileTouch }
  | ({ kind: "spawn" } & Spawn)
);

export interface ToolCall {
  name: string;
  input: Record<string, unknown>;
}

interface Answered {
  call: ToolCall;
  at: number;
  by: string;
  failed: boolean;
  cwd?: string;
  result: unknown;
}

type Touched = Omit<FileTouch, "path" | "by" | "at">;

const WRITERS = new Set(["Write", "NotebookEdit"]);

const said = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

const ranOf = ({ call: { input }, at, by, failed, cwd }: Answered): TurnEvent[] => {
  const command = Json.text(input.command);
  if (!command) return [];
  const ran: ReceiptCommand = {
    command,
    ...filled({ description: Json.text(input.description), failed, background: input.run_in_background === true }),
  };
  const removed = failed ? [] : removedPaths(command, cwd);
  return [
    { at, by, kind: "ran", ran },
    ...removed.map((path): TurnEvent => ({ at, by, kind: "touch", touch: { path, kind: "delete", by, at } })),
  ];
};

const touchOf = ({ call: { name, input }, result }: Answered): Touched | undefined => {
  const detail = Json.record(result);
  const prior = said(detail?.originalFile);
  if (WRITERS.has(name)) {
    const content = said(detail?.content) ?? Json.text(input.content);
    return { kind: "write", prior, content, created: detail?.type === "create" || undefined };
  }
  if (name !== "Edit") return undefined;
  const old = said(input.old_string);
  const next = said(input.new_string);
  if (typeof old !== "string" || typeof next !== "string") return { kind: "edit", prior };
  return { kind: "edit", prior, edit: { old, new: next, all: input.replace_all === true || undefined } };
};

// The result's echo beats the call's argument: a relative file_path was resolved by the tool.
const filePathOf = ({ call: { input }, result }: Answered): string | undefined => {
  const detail = Json.record(result);
  const path =
    Json.text(detail?.filePath) ??
    Json.text(Json.record(detail?.file)?.filePath) ??
    Json.text(input.file_path) ??
    Json.text(input.notebook_path);
  return path && isAbsolute(path) ? path : undefined;
};

/** What an answered tool call did: ran a command, read a file or changed one. */
export const eventsOf = (answered: Answered): TurnEvent[] => {
  const { call, at, by, failed } = answered;
  if (call.name === "Bash" || call.name === "bash") return ranOf(answered);
  const path = failed ? undefined : filePathOf(answered);
  if (!path) return [];
  if (call.name === "Read") return [{ at, by, kind: "read", path }];
  const touch = touchOf(answered);
  return touch ? [{ at, by, kind: "touch", touch: { path, ...touch, by, at } }] : [];
};

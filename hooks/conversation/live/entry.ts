import type { Args } from "claude-code";

import type { LiveEntry } from "../../../shared/types/conversation/turn/live";
import { Reminder } from "../../../shared/utils/conversation/reminder";

type Row = Args<"session.append">;
type Block = Row["message"]["content"][number];

export interface Waited {
  at: number;
  text: string;
}

export interface HeardRow {
  at: number;
  effort?: string;
  mode?: string;
  parent?: string;
  /** What the tool answered with, before it was put in words for the model. */
  result?: unknown;
  row: Row;
  sizes?: { before: number; after: number };
  /** The words of a message that waited in the queue, which its delivery carries inside a reminder. */
  waited?: Waited;
  /** The queue names a message that no longer waits. */
  isLeaving?: boolean;
  /** The first row after a compaction, which holds the summary. */
  isSummary?: boolean;
}

// What a file holds and what an edit replaces reach the chat as the call's diff, so the call goes without them.
const FILE_WORDS = new Set(["content", "new_string", "old_string", "new_source", "edits"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && !!value && !Array.isArray(value);

const inputOf = (input: unknown): unknown =>
  isRecord(input) ? Object.fromEntries(Object.entries(input).filter(([key]) => !FILE_WORDS.has(key))) : input;

const wordsOf = (content: unknown): Block[] => {
  if (typeof content === "string") return [{ type: "text", text: content }];
  if (!Array.isArray(content)) return [];
  return content.flatMap((part) =>
    isRecord(part) && typeof part.text === "string" ? [{ type: "text", text: part.text }] : [],
  );
};

const blockOf = (block: Block): Block[] => {
  if (block.type === "text") return [{ type: "text", text: block.text }];
  if (block.type === "thinking") return [{ type: "thinking", thinking: block.thinking }];
  if (block.type === "tool_use") return [{ ...block, input: inputOf(block.input) }];
  if (block.type === "tool_result") return [{ ...block, content: wordsOf(block.content) }];
  return [];
};

const resultOf = (result: unknown): Record<string, unknown> | undefined => {
  if (!isRecord(result)) return undefined;
  const { type, content, structuredPatch, file } = result;
  return {
    type,
    structuredPatch,
    ...(type === "create" ? { content } : {}),
    ...(isRecord(file) ? { file: {} } : {}),
  };
};

const originOf = ({ origin }: Row): unknown =>
  origin.kind === "composer" || origin.kind === "bridge" ? { kind: "human" } : origin;

const textOf = ({ message }: Row): string =>
  message.content.flatMap(({ text }) => (typeof text === "string" ? [text] : [])).join("\n");

// Claude Code queues what the mod submits without telling the mod, so those words are read from their reminder.
const attachmentOf = ({ row, waited }: HeardRow): Record<string, unknown> | undefined => {
  if (row.message.name !== "queued_command") return undefined;
  const prompt = waited?.text ?? Reminder.typed(textOf(row));
  if (!prompt) return undefined;
  return { type: "queued_command", commandMode: "prompt", prompt, origin: originOf(row) };
};

// Claude Code keeps a row the mod adds as a note inside the next request, and tells the mod about it only here.
const noteOf = ({ message, origin }: Row): Record<string, unknown> | undefined => {
  if (message.type !== "user" || !("name" in origin) || origin.name !== "sidecar") return undefined;
  const heldContent = message.content.flatMap(({ text }) => (typeof text === "string" ? [text] : []));
  return { type: "plugin_note", plugin: "sidecar", heldContent };
};

/** The row as the transcript has it, or nothing for a row no chat shows. */
export const entryOf = (heard: HeardRow): LiveEntry | undefined => {
  const { row, at, effort, mode, parent, result, sizes, isLeaving, isSummary } = heard;
  const { message, door, origin, uuid, agentId } = row;
  const base = {
    uuid,
    timestamp: at,
    ...(parent ? { parentUuid: parent } : {}),
    ...(agentId ? { isSidechain: true } : {}),
  };
  if (door === "queue")
    return {
      type: "queue-operation",
      operation: isLeaving ? "remove" : "enqueue",
      timestamp: at,
      content: textOf(row),
    };
  if (door === "note") {
    const attachment = noteOf(row);
    if (attachment) return { ...base, type: "attachment", attachment };
  }
  if (message.type === "attachment") {
    const attachment = attachmentOf(heard);
    return attachment && { ...base, type: "attachment", timestamp: heard.waited?.at ?? at, attachment };
  }
  if (message.type === "system")
    return {
      ...base,
      type: "system",
      subtype: message.name,
      content: textOf(row),
      ...(sizes ? { compactMetadata: { preTokens: sizes.before, postTokens: sizes.after } } : {}),
    };
  const content = message.content.flatMap(blockOf);
  if (message.type === "assistant")
    return {
      ...base,
      type: "assistant",
      message: { role: "assistant", content, ...("model" in origin ? { model: origin.model } : {}) },
      ...(effort ? { effort } : {}),
    };
  return {
    ...base,
    type: "user",
    message: { role: "user", content },
    origin: originOf(row),
    ...(message.isMeta ? { isMeta: true } : {}),
    ...(message.isMeta && door === "tool-message" ? { turnCompanion: true } : {}),
    ...(isSummary ? { isCompactSummary: true } : {}),
    ...(mode ? { permissionMode: mode } : {}),
    ...(result ? { toolUseResult: resultOf(result) } : {}),
  };
};

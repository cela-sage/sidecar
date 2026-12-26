import { randomUUID } from "node:crypto";
import z from "zod";
import { MessageAsk } from "../../../../shared/types/conversation/turn/message.ts";
import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Documents } from "../../../db/documents.ts";
import { entryTurns } from "./entry.ts";
import type { Moved } from "../../../../shared/types/conversation/status.ts";
import type { ConversationTurn } from "../turn/chat.ts";
import { LiveTurns } from "../turn/live.ts";

const Row = z.object({ id: z.uuid(), at: z.number(), text: z.string(), ask: MessageAsk.optional() });
type Row = z.infer<typeof Row>;

export type ScriptedEntry = Record<string, unknown>;

export interface Script {
  /** The conversation of the agent in whose name it is. */
  key: string;
  text: string;
  ask?: MessageAsk;
}

export interface ScriptedSpan {
  key: string;
  from?: number;
  until?: number;
}

const KIND = "scripted";

const rowsOf = (key: string): Row[] => Documents.get({ kind: KIND, key, schema: z.array(Row) }) ?? [];

// The shape an agent's own message leaves in its transcript, so whoever reads a chat or a card in it needs no second way.
const entryOf = ({ id, at, text, ask }: Row): ScriptedEntry => ({
  type: "assistant",
  uuid: id,
  timestamp: new Date(at).toISOString(),
  message: { content: [{ type: "tool_use", id, name: MessageTool.ID, input: { text, ...filled({ ask }) } }] },
});

const write = ({ key, ...script }: Script): void => {
  const row = { id: randomUUID(), at: Date.now(), ...script };
  Documents.put({ kind: KIND, key, value: [...rowsOf(key), row] });
  LiveTurns.add(key, entryOf(row));
};

const carry = ({ from, to }: Moved): void => {
  const rows = rowsOf(from);
  if (!rows.length) return;
  Documents.put({ kind: KIND, key: to, value: rows });
  Documents.drop(KIND, from);
};

const entries = (key: string): ScriptedEntry[] => rowsOf(key).map(entryOf);

/** Puts the messages of a stretch of a chat between the turns read from its transcript. */
const into = (
  turns: ConversationTurn[],
  { key, from = 0, until = Number.POSITIVE_INFINITY }: ScriptedSpan,
): ConversationTurn[] => {
  const held = new Set(turns.map(({ row }) => row));
  const all = [...turns];
  for (const one of entries(key).flatMap(entryTurns)) {
    if (held.has(one.row) || one.at < from || one.at >= until) continue;
    const next = all.findIndex(({ at }) => at > one.at);
    all.splice(next < 0 ? all.length : next, 0, one);
  }
  return all;
};

/** What Sidecar writes in an agent's chat in its name, for when it can't write itself. No transcript holds it. */
export const Scripted = { carry, entries, into, write };

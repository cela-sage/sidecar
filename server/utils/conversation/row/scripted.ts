import { randomUUID } from "node:crypto";
import z from "zod";
import { SidecarConfig } from "../../../../lib/config.ts";
import { MessageAsk } from "../../../../shared/types/conversation/turn/message.ts";
import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Documents } from "../../../db/documents.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { entryTurns } from "./entry.ts";
import type { Moved } from "../../../../shared/types/conversation/status.ts";
import type { ConversationTurn } from "../turn/chat.ts";
import { LiveTurns } from "../turn/live.ts";

const Row = z.object({
  id: z.uuid(),
  at: z.number(),
  text: z.string(),
  ask: MessageAsk.optional(),
  isHis: z.boolean().optional(),
});
type Row = z.infer<typeof Row>;

export type ScriptedEntry = Record<string, unknown>;

export interface Script {
  /** The conversation of the agent in whose name it is. */
  key: string;
  text: string;
  ask?: MessageAsk;
  /** The user's own words, said where that agent could not hear them. */
  isHis?: boolean;
}

export type ScriptedWords = Pick<Script, "isHis" | "text">;

export interface ScriptedSpan {
  key: string;
  from?: number;
  until?: number;
}

const KIND = "scripted";
const AS_USER = { kind: "plugin", name: "sidecar", asUser: true };

const rowsOf = (key: string): Row[] => Documents.get({ kind: KIND, key, schema: z.array(Row) }) ?? [];

// The shape the user's words and an agent's own message leave in its transcript, so whoever reads a chat or a card in it needs no second way.
const entryOf = ({ id, at, text, ask, isHis }: Row): ScriptedEntry => {
  const row = { uuid: id, timestamp: new Date(at).toISOString() };
  if (isHis) return { ...row, type: "user", origin: AS_USER, message: { content: [{ type: "text", text }] } };
  const input = { text, ...filled({ ask }) };
  return { ...row, type: "assistant", message: { content: [{ type: "tool_use", id, name: MessageTool.ID, input }] } };
};

const write = ({ key, ...script }: Script): void => {
  const row = { id: randomUUID(), at: Date.now(), ...script };
  Documents.put({ kind: KIND, key, value: [...rowsOf(key), row] });
  LiveTurns.add(key, entryOf(row));
};

export interface ScriptedTalk {
  key: string;
  said: ScriptedWords[];
}

/** Puts a talk that is over in the chat at once, since the user read it elsewhere. */
const move = ({ key, said }: ScriptedTalk): void => {
  const at = Date.now();
  const rows = said.map((one) => ({ id: randomUUID(), at, ...one }));
  Documents.put({ kind: KIND, key, value: [...rowsOf(key), ...rows] });
  LiveTurns.miss(key, transcriptOf(key)?.path ?? "");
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

/** The same words for the agent itself, which goes on from them. */
const told = (said: ScriptedWords[]): string => {
  const lines = said.map(({ isHis, text }) => `${isHis ? SidecarConfig.userAtStart() : "You"}: ${text}`);
  return `Sidecar wrote your side of it. It is said, so go on from it and do not say it again.\n\n${lines.join("\n")}`;
};

/** What a chat held before the agent's first turn, for that agent as it starts. */
const before = (key: string): string | undefined => {
  const said = rowsOf(key);
  return said.length ? `This was said in this chat before you started. ${told(said)}` : undefined;
};

/** What Sidecar writes in an agent's chat in its name, for when it can't write itself. No transcript holds it. */
export const Scripted = { before, carry, entries, into, move, told, write };

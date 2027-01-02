import { randomUUID } from "node:crypto";
import { isEqual, omit } from "es-toolkit";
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
  card: z.string().optional(),
  isHis: z.boolean().optional(),
});
type Row = z.infer<typeof Row>;

export type ScriptedEntry = Record<string, unknown>;

export interface Script {
  key: string;
  text: string;
  ask?: MessageAsk;
  card?: string;
  isHis?: boolean;
}

export type Rewording = Omit<Script, "card" | "isHis"> & { card: string };

export type ScriptedWords = Pick<Script, "isHis" | "text">;

export interface ScriptedSpan {
  key: string;
  from?: number;
  until?: number;
}

const KIND = "scripted";

const rowsOf = (key: string): Row[] => Documents.get({ kind: KIND, key, schema: z.array(Row) }) ?? [];

// The shape a transcript holds, so whoever reads a chat or a card in it needs no second way.
const entryOf = ({ id, at, text, ask, isHis }: Row): ScriptedEntry => {
  const row = { uuid: id, timestamp: new Date(at).toISOString() };
  if (isHis) {
    const origin = { kind: "plugin", name: "sidecar", asUser: true };
    return { ...row, type: "user", origin, message: { content: [{ type: "text", text }] } };
  }
  const input = ask ? { ask: { question: text, ...ask } } : { text };
  return { ...row, type: "assistant", message: { content: [{ type: "tool_use", id, name: MessageTool.ID, input }] } };
};

const write = ({ key, ...script }: Script): string => {
  const row = { id: randomUUID(), at: Date.now(), ...script };
  Documents.put({ kind: KIND, key, value: [...rowsOf(key), row] });
  LiveTurns.add(key, entryOf(row));
  return row.id;
};

const reword = ({ key, card, text, ask }: Rewording): void => {
  const rows = rowsOf(key);
  const was = rows.findLast((row) => row.card === card);
  if (!was) return;
  const now = { ...omit(was, ["ask"]), text, ...filled({ ask }) };
  if (isEqual(was, now)) return;
  Documents.put({ kind: KIND, key, value: rows.map((row) => (row === was ? now : row)) });
  LiveTurns.reword(key, entryTurns(entryOf(now)));
};

export interface ScriptedTalk {
  key: string;
  said: ScriptedWords[];
}

// The user has read this talk elsewhere, and rows added live would come in one by one.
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

const told = (said: ScriptedWords[]): string => {
  const lines = said.map(({ isHis, text }) => `${isHis ? SidecarConfig.userAtStart() : "You"}: ${text}`);
  return `Sidecar wrote your side of it. It is said, so go on from it and do not say it again.\n\n${lines.join("\n")}`;
};

const before = (key: string): string | undefined => {
  const said = rowsOf(key);
  return said.length ? `This was said in this chat before you started. ${told(said)}` : undefined;
};

export const Scripted = { before, carry, entries, into, move, reword, told, write };

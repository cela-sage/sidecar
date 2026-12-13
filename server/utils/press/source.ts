import { readFileSync } from "node:fs";
import type { Node } from "comark";
import { Json } from "../../../lib/json.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { MarkdownTree } from "../../../shared/utils/markdown/index.ts";
import { PressGates } from "../../../shared/utils/press/index.ts";
import { entryTurns } from "../sessions/conversation.ts";
import { transcriptIndex } from "../sessions/transcripts.ts";
import { TaskCaller, type Caller } from "../tasks/caller.ts";
import { PressPlaces } from "./places.ts";

export interface Reply {
  nodes: Node[];
  author: Caller;
}

export interface ReplyOptions {
  conversation: string;
  turn: string;
}

const parse = MarkdownTree.parser({ surface: "chat" });

const WORDS = new Set(["narration", "answer"]);

const textOf = (path: string, turn: string): string | undefined => {
  const entry = readFileSync(path, "utf8")
    .split("\n")
    .filter((one) => one.includes(turn))
    .map(Json.recordOf)
    .find((one) => one?.uuid === turn);
  if (entry?.type !== "assistant") return undefined;
  return entryTurns(entry).find((one) => one.role === "assistant" && WORDS.has(one.kind ?? ""))?.text;
};

// The page's copy of a card is never the permission, so a press reads the reply again from the conversation's own transcript.
const of = async ({ conversation, turn }: ReplyOptions): Promise<Reply> => {
  const ref = transcriptIndex().get(conversation);
  const text = ref && textOf(ref.path, turn);
  if (!text) throw new Refusal(`no reply ${turn} of ${conversation} holds this card, so nothing was done`, 2);
  const author = TaskCaller.of(conversation);
  const writer = author.seat?.role;
  const { nodes } = await parse(text);
  const seats = { author: author.seat, placeOf: PressPlaces.placeOf, teams: PressPlaces.teams() };
  const checked = MarkdownTree.check(PressGates.gate(nodes, seats), { gate: true, ...(writer ? { writer } : {}) });
  return { nodes: checked, author };
};

export const Replies = { of };

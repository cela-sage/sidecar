import { statSync } from "node:fs";
import type { Node } from "comark";
import { Json } from "../../../lib/json.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { MarkdownTree } from "../../../shared/utils/markdown/index.ts";
import { PressGates } from "../../../shared/utils/press/index.ts";
import { entryTurns } from "../conversation/turn/chat.ts";
import { readBack, transcriptIndex } from "../conversation/list/transcripts.ts";
import { TaskCaller, type Caller } from "../workstream/caller.ts";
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

const sayingOf = (entry: Record<string, unknown>): string | undefined => {
  if (entry.type !== "assistant") return undefined;
  return entryTurns(entry).find((one) => one.role === "assistant" && WORDS.has(one.kind ?? ""))?.text;
};

const checkedOf = async (text: string, author: Caller): Promise<Node[]> => {
  const writer = author.seat?.role;
  const { nodes } = await parse(text);
  const seats = { author: author.seat, placeOf: PressPlaces.placeOf, teams: PressPlaces.teams() };
  return MarkdownTree.check(PressGates.gate(nodes, seats), { gate: true, ...(writer ? { writer } : {}) });
};

const entryOf = (path: string, turn: string): Record<string, unknown> | undefined => {
  let found: Record<string, unknown> | undefined;
  readBack({
    path,
    from: 0,
    to: statSync(path).size,
    mark: Buffer.from(turn),
    visit: (line) => {
      found = Json.recordOf(line.toString("utf8"));
      return found?.uuid === turn;
    },
  });
  return found?.uuid === turn ? found : undefined;
};

// The page's copy of a card is never the permission, so a press reads the reply again from the conversation's own transcript.
const of = async ({ conversation, turn }: ReplyOptions): Promise<Reply> => {
  const ref = transcriptIndex().get(conversation);
  const entry = ref && entryOf(ref.path, turn);
  const text = entry && sayingOf(entry);
  if (!text) throw new Refusal(`no reply ${turn} of ${conversation} holds this card, so nothing was done`, 2);
  const author = TaskCaller.of(conversation);
  return { nodes: await checkedOf(text, author), author };
};

export const Replies = { checkedOf, of, sayingOf };

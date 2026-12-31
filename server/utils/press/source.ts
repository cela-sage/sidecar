import { statSync } from "node:fs";
import type { Node } from "comark";
import { Json } from "../../../lib/json.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { MarkdownTree } from "../../../shared/utils/markdown/index.ts";
import { PressGates } from "../../../shared/utils/press/index.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { entryTurns } from "../conversation/row/entry.ts";
import { readBack, transcriptOf } from "../conversation/list/transcripts.ts";
import { Scripted } from "../conversation/row/scripted.ts";
import type { ConversationTurn } from "../conversation/turn/chat.ts";
import { ChannelStore, type ChannelEntry } from "../channel/store.ts";
import type { Caller } from "../workstream/caller.ts";
import { PressAuthors } from "./author.ts";
import { PressPlaces } from "./places.ts";

export interface Reply {
  nodes: Node[];
  text: string;
  author: Caller;
}

export interface ReplyOptions {
  conversation: string;
  turn: string;
  channel?: string;
}

type PostEntry = Extract<ChannelEntry, { kind: "post" }>;

const parse = MarkdownTree.parser({ surface: "chat" });

const WORDS = new Set(["narration", "answer", "message"]);

const sayingOf = (entry: Record<string, unknown>): ConversationTurn | undefined => {
  if (entry.type !== "assistant") return undefined;
  return entryTurns(entry).find((one) => one.role === "assistant" && WORDS.has(one.kind ?? ""));
};

const checkedOf = async (text: string, author: Caller): Promise<Node[]> => {
  const writer = author.seat?.role;
  const { nodes } = await parse(text);
  const seats = { author: author.seat, placeOf: PressPlaces.placeOf, teams: PressPlaces.teams() };
  return MarkdownTree.check(PressGates.gate(nodes, seats), { gate: true, ...filled({ writer }) });
};

interface Row {
  at: number;
  entry: Record<string, unknown>;
}

const rowOf = (path: string, turn: string): Row | undefined => {
  let found: Row | undefined;
  readBack({
    path,
    from: 0,
    to: statSync(path).size,
    mark: Buffer.from(turn),
    visit: (line, at) => {
      const entry = Json.recordOf(line.toString("utf8"));
      if (entry?.uuid === turn) found = { at, entry };
      return !!found;
    },
  });
  return found;
};

const replyText = ({ conversation, turn }: ReplyOptions): string | undefined => {
  const ref = transcriptOf(conversation);
  const scripted = Scripted.entries(conversation).find(({ uuid }) => uuid === turn);
  const entry = scripted ?? (ref && rowOf(ref.path, turn)?.entry);
  return entry && sayingOf(entry)?.text;
};

const postText = ({ conversation, turn }: ReplyOptions, channel: string): string | undefined =>
  ChannelStore.read(channel).find(
    (one): one is PostEntry => one.kind === "post" && one.id === turn && one.by === conversation,
  )?.text;

// The page's copy of a card is never the permission, so a press reads the card again from the transcript or channel that holds it.
const of = async ({ channel, ...spot }: ReplyOptions): Promise<Reply> => {
  const { conversation, turn } = spot;
  const text = channel ? postText(spot, channel) : replyText(spot);
  const holder = channel ? `post ${turn} by ${conversation} in #${channel}` : `reply ${turn} of ${conversation}`;
  if (!text) throw new Refusal(`no ${holder} holds this card, so nothing was done`, 2);
  const author = PressAuthors.of(conversation);
  return { nodes: await checkedOf(text, author), author, text };
};

export const Replies = { checkedOf, of, rowOf, sayingOf };

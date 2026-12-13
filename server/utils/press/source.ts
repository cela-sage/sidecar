import { readFileSync } from "node:fs";
import { createMarkdownParser, type Node } from "comark";
import components from "comark/plugins/components";
import taskList from "comark/plugins/task-list";
import { Json } from "../../../lib/json.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { entryTurns } from "../sessions/conversation.ts";
import { transcriptIndex } from "../sessions/transcripts.ts";
import { TaskCaller, type Caller } from "../tasks/caller.ts";

export interface Reply {
  nodes: Node[];
  author: Caller;
}

export interface ReplyOptions {
  conversation: string;
  turn: string;
}

const parser = createMarkdownParser({
  autoClose: false,
  plugins: [taskList(), components()],
  registerDefaultPlugins: false,
});

const WORDS = new Set(["narration", "answer"]);

const textOf = (path: string, turn: string): string | undefined => {
  const line = readFileSync(path, "utf8")
    .split("\n")
    .find((one) => one.includes(turn));
  const entry = line ? Json.recordOf(line) : undefined;
  if (entry?.uuid !== turn || entry.type !== "assistant") return undefined;
  return entryTurns(entry).find((one) => one.role === "assistant" && WORDS.has(one.kind ?? ""))?.text;
};

// The page's copy of a card is never the permission, so a press reads the reply again from the conversation's own transcript.
const of = async ({ conversation, turn }: ReplyOptions): Promise<Reply> => {
  const ref = transcriptIndex().get(conversation);
  const text = ref && textOf(ref.path, turn);
  if (!text) throw new Refusal(`no reply ${turn} of ${conversation} holds this card, so nothing was done`, 2);
  return { nodes: (await parser(text)).nodes, author: TaskCaller.of(conversation) };
};

export const Replies = { of };

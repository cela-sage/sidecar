import type { ElementNode, Node } from "comark";
import { filled } from "../../../../shared/utils/filled.ts";
import { Spans, type Span } from "../../../../shared/utils/spans.ts";
import { ProseWords } from "./words.ts";

export interface ConversationRef extends Span {
  key: string;
  /** What it was called where it was written, which stands in for a conversation nobody knows. */
  title?: string;
}

// The @ keeps a short git hash in prose from reading as a conversation.
const REF = /(?<![\w@])@(?:([^@()\n]{1,120}?) \(([0-9a-f]{8})\)|([0-9a-f]{8}))(?![\w-])/g;
const KEY = /^[0-9a-f]{8}$/;
const VERBATIM = new Set(["a", "code", "pre", "line-ref", "mention-ref", "tag"]);

// The chip keeps the code as its fallback, so a key or title nobody knows stays code.
const inCode = (node: ElementNode, titles?: ReadonlyMap<string, string>): Node | undefined => {
  const only = node[0] === "code" ? ProseWords.onlyText(node) : undefined;
  const key = only && (KEY.test(only) ? only : titles?.get(only));
  return key ? ["tag", { agent: key }, node] : undefined;
};

const of = (text: string): ConversationRef[] =>
  Spans.of(text, REF).map(({ hit, ...span }) => ({
    ...span,
    key: hit[2] ?? hit[3] ?? "",
    ...filled({ title: hit[1] }),
  }));

const split = (text: string): Node[] =>
  Spans.cut({
    text,
    spans: of(text),
    partOf: ({ key, title }, raw): Node => ["tag", { agent: key }, title ?? raw],
    wordsOf: (words) => words,
  });

const withRefs = (nodes: Node[], titles?: ReadonlyMap<string, string>): Node[] =>
  ProseWords.mark(nodes, { split, verbatim: VERBATIM, whole: (node) => inCode(node, titles) });

export const ConversationRefs = { withRefs };

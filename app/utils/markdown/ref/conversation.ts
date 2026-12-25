import type { Node } from "comark";
import { Spans, type Span } from "../../../../shared/utils/spans.ts";

export interface ConversationRef extends Span {
  key: string;
}

// The @ keeps a short git hash in prose from reading as a conversation.
const REF = /(?<![\w@])@(?:([^@()\n]{1,120}?) \(([0-9a-f]{8})\)|([0-9a-f]{8}))(?![\w-])/g;
const KEY = /^[0-9a-f]{8}$/;
const VERBATIM = new Set(["a", "code", "pre", "line-ref", "mention-ref", "tag"]);

// The chip keeps the code as its fallback, so a key or title nobody knows stays code.
const keyOf = (node: Node, titles?: ReadonlyMap<string, string>): string | undefined => {
  if (typeof node === "string") return undefined;
  const [tag, , only, ...rest] = node;
  if (tag !== "code" || rest.length || typeof only !== "string") return undefined;
  return KEY.test(only) ? only : titles?.get(only);
};

const of = (text: string): ConversationRef[] =>
  Spans.of(text, REF).map(({ hit, ...span }) => ({ ...span, key: hit[2] ?? hit[3] ?? "" }));

const split = (text: string): Node[] =>
  Spans.cut({
    text,
    spans: of(text),
    partOf: ({ key }, raw): Node => ["tag", { agent: key }, raw],
    wordsOf: (words) => words,
  });

const withRefs = (nodes: Node[], titles?: ReadonlyMap<string, string>): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (typeof node === "string") return split(node);
    const key = keyOf(node, titles);
    if (key) return [["tag", { agent: key }, node]];
    const [tag, attrs, ...children] = node;
    if (!tag || VERBATIM.has(tag)) return [node];
    return [[tag, attrs, ...withRefs(children, titles)]];
  });

export const ConversationRefs = { withRefs };

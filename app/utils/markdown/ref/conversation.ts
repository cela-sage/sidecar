import type { ElementNode, Node } from "comark";
import { Handles } from "../../../../shared/utils/handles.ts";
import { Spans } from "../../../../shared/utils/spans.ts";
import { ProseWords } from "./words.ts";

const KEY = /^[0-9a-f]{8}$/;
const VERBATIM = new Set(["a", "code", "pre", "line-ref", "mention-ref", "tag"]);

// The chip keeps the code as its fallback, so a key or title nobody knows stays code.
const inCode = (node: ElementNode, titles?: ReadonlyMap<string, string>): Node | undefined => {
  const only = node[0] === "code" ? ProseWords.onlyText(node) : undefined;
  const key = only && (KEY.test(only) ? only : titles?.get(only));
  return key ? ["tag", { agent: key }, node] : undefined;
};

const split = (text: string): Node[] =>
  Spans.cut({
    text,
    spans: Handles.conversations(text),
    partOf: ({ key, name }, raw): Node => ["tag", { agent: key }, name ?? raw],
    wordsOf: (words) => words,
  });

const withRefs = (nodes: Node[], titles?: ReadonlyMap<string, string>): Node[] =>
  ProseWords.mark(nodes, { split, verbatim: VERBATIM, whole: (node) => inCode(node, titles) });

export const ConversationRefs = { withRefs };

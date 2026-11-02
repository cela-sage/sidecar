import type { Node } from "comark";
import { Handles } from "../../shared/utils/handles.ts";

const VERBATIM = new Set(["code", "pre", "mention-ref"]);

const split = (text: string): Node[] => {
  const out: Node[] = [];
  let at = 0;
  for (const { start, end, word } of Handles.of(text)) {
    if (start > at) out.push(text.slice(at, start));
    out.push(["mention-ref", { word }, text.slice(start, end)]);
    at = end;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
};

// Handles is the server's own reader, so what a post marks is what it notified. Who a word reaches is read at draw time.
const withMentions = (nodes: Node[]): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (typeof node === "string") return split(node);
    const [tag, attrs, ...children] = node;
    if (!tag || VERBATIM.has(tag)) return [node];
    return [[tag, attrs, ...withMentions(children as Node[])]];
  });

export const MentionRefs = { withMentions };

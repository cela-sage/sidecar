import type { Node } from "comark";
import { type Span, Spans } from "../../../../shared/utils/spans.ts";
import { ProseWords } from "./words.ts";

// A # inside a word or a path, such as a URL fragment or an entity, never starts a channel.
const SLUG = /(?<![\p{L}\p{N}_&/#-])#([a-z0-9][a-z0-9-]*)(?![\p{L}\p{N}_-])/giu;
const VERBATIM = new Set([
  "a",
  "code",
  "pre",
  "line-ref",
  "media-ref",
  "media-set",
  "mention-ref",
  "page-frame",
  "tag",
]);

export interface ChannelRef extends Span {
  slug: string;
}

const of = (text: string): ChannelRef[] =>
  Spans.of(text, SLUG).map(({ hit, ...span }) => ({ ...span, slug: (hit[1] ?? "").toLowerCase() }));

const split = (text: string): Node[] =>
  Spans.cut({
    text,
    spans: of(text),
    partOf: ({ slug }, raw): Node => ["tag", { channel: slug }, raw],
    wordsOf: (words) => words,
  });

const withRefs = (nodes: Node[]): Node[] => ProseWords.mark(nodes, { split, verbatim: VERBATIM });

export const ChannelRefs = { of, withRefs };

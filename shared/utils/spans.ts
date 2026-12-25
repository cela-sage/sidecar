export interface Span {
  start: number;
  end: number;
}

export interface FoundSpan extends Span {
  hit: RegExpExecArray;
}

export interface SpanCutOptions<Marked extends Span, Part> {
  text: string;
  /** In the order they stand. One that starts inside the span before it is left out. */
  spans: Iterable<Marked>;
  partOf: (span: Marked, raw: string) => Part;
  wordsOf: (words: string) => Part;
}

const of = (text: string, pattern: RegExp): FoundSpan[] =>
  [...text.matchAll(pattern)].map((hit) => ({ start: hit.index, end: hit.index + hit[0].length, hit }));

/** Cuts a text at its spans: each span becomes a part, and so do the words before, between and after them. */
const cut = <Marked extends Span, Part>({ text, spans, partOf, wordsOf }: SpanCutOptions<Marked, Part>): Part[] => {
  const parts: Part[] = [];
  let at = 0;
  for (const span of spans) {
    if (span.start < at) continue;
    if (span.start > at) parts.push(wordsOf(text.slice(at, span.start)));
    parts.push(partOf(span, text.slice(span.start, span.end)));
    at = span.end;
  }
  if (at < text.length) parts.push(wordsOf(text.slice(at)));
  return parts;
};

export const Spans = { cut, of };

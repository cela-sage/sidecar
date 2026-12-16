import type { SearchSegment } from "~~/shared/types/search";

export type VerdictWord = "yes" | "no";

export interface VerdictLine {
  verdict?: VerdictWord;
  segments: SearchSegment[];
}

// A reply that answers yes or no opens on its reaction's emoji, which Ink draws as a state mark instead.
const PATTERN = /^(?:\p{Extended_Pictographic}️?\s)+(?=(yes|no),)/u;

const lineOf = (segments: SearchSegment[]): VerdictLine => {
  const [first, ...rest] = segments;
  const [stood, said] = (first && PATTERN.exec(first.text)) || [];
  if (!first || !stood || (said !== "yes" && said !== "no")) return { segments };
  return { verdict: said, segments: [{ ...first, text: first.text.slice(stood.length) }, ...rest] };
};

export const Verdict = { lineOf };

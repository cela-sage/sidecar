import type { SearchSegment } from "~~/shared/types/search";

export type VerdictWord = "yes" | "no";

export type VerdictPart = SearchSegment | { verdict: VerdictWord };

const MARKS: Record<string, VerdictWord> = { "✅": "yes", "❌": "no" };

// The reactions that answer yes or no stand in a post's words as colour emoji, which Ink draws as its state marks.
const SPLIT = /(✅|❌)️?/u;

const partsOf = (segments: SearchSegment[]): VerdictPart[] =>
  segments.flatMap((one) =>
    one.text.split(SPLIT).flatMap((text): VerdictPart[] => {
      const verdict = MARKS[text];
      if (verdict) return [{ verdict }];
      return text ? [{ ...one, text }] : [];
    }),
  );

export const Verdict = { partsOf };

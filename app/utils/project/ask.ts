import type { ChartChange } from "~~/shared/utils/project";

const WORDS_MOST = 4;

const bare = (text = ""): string =>
  text
    .trim()
    .replace(/^["'“]|["'”]$/g, "")
    .replace(/^(?:the|a|an|our|my)\s+/i, "")
    .replace(/^(?:new\s+)?(?:domain|team)\s+(?:called|named|for)?\s*/i, "")
    .replace(/\s+(?:domain|team)$/i, "")
    .trim();

const titled = (text = ""): string => capital(bare(text));

// Words that point at something or count it say no name, so an ask with one is not a plain change.
const VAGUE =
  /[,;:?]|\b(?:a few|all|and|another|any|because|both|domains|each|every|fewer|into|it|less|more|one|other|others|same|so|some|teams|that|them|these|this|those|which|who)\b/i;

const isName = (text: string): boolean => !!text && text.split(/\s+/).length <= WORDS_MOST && !VAGUE.test(text);

const READS: [RegExp, (hit: string[]) => ChartChange][] = [
  [/^undo\b.*$/i, () => ({ kind: "undo" })],
  [
    /^(?:merge|join|combine)\s+(.+?)\s+(?:into|with|and|to)\s+(.+)$/i,
    ([, a, b]) => ({ into: bare(b), kind: "merge", name: bare(a) }),
  ],
  [/^move\s+(.+?)\s+(?:to|into|under)\s+(.+)$/i, ([, a, b]) => ({ into: bare(b), kind: "move", name: bare(a) })],
  [/^(?:rename|call)\s+(.+?)\s+(?:to|as)\s+(.+)$/i, ([, a, b]) => ({ kind: "rename", name: bare(a), to: titled(b) })],
  [/^(?:remove|drop|delete|leave out)\s+(.+)$/i, ([, a]) => ({ kind: "remove", name: bare(a) })],
  [
    /^(?:add|create|open)\s+(.+?)\s+(?:to|in|under)\s+(.+)$/i,
    ([, a, b]) => ({ home: bare(b), kind: "add", name: titled(a) }),
  ],
  [/^(?:add|create|open)\s+(.+)$/i, ([, a]) => ({ kind: "add", name: titled(a) })],
];

const namesOf = (ask: ChartChange): string[] =>
  Object.entries(ask).flatMap(([key, text]) => (key === "kind" ? [] : [text]));

/** Reads an ask that names one plain change, which runs at once. Any other one is for Chief of Staff to think about. */
const of = (said: string): ChartChange | undefined => {
  const text = said
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/^please\s+/i, "");
  for (const [pattern, read] of READS) {
    const hit = pattern.exec(text);
    if (!hit) continue;
    const ask = read([...hit]);
    if (namesOf(ask).every(isName)) return ask;
  }
  return undefined;
};

export const ChartAsks = { of };

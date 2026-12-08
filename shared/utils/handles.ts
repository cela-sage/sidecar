export interface Handle {
  start: number;
  end: number;
  word: string;
}

export type RefKind = "conversation" | "ticket";

export interface MentionRef {
  start: number;
  end: number;
  kind: RefKind;
  title: string;
  id: string;
}

// A name followed by a slash is a scoped package or a path, and the lookahead stops it backing off to a shorter name.
const HANDLE = /(?<![\p{L}\p{N}_@./-])@([\p{L}\p{N}_-]+)(?![\p{L}\p{N}_/-])/gu;
const CODE = /```[\s\S]*?(?:```|$)|`[^`\n]*`/g;

// The old @[Title] (key) stays a conversation, and the space before the bracket keeps ![Title] (slug) from reading as an image.
const REFS: { kind: RefKind; pattern: RegExp }[] = [
  { kind: "conversation", pattern: /(?<![\p{L}\p{N}_&/#])#(\[[^\]\n]+\][^()\n]*?) \(([0-9a-f]{8})\)/gu },
  { kind: "conversation", pattern: /(?<![\p{L}\p{N}_@])@(\[[^\]\n]+\][^@()\n]*?) \(([0-9a-f]{8})\)/gu },
  { kind: "ticket", pattern: /(?<![\p{L}\p{N}_&/!])!\[([^\]\n]+)\] \(([A-Za-z0-9][A-Za-z0-9-]*)\)/gu },
];

// Backticks keep a mention as the word itself, the way Slack leaves code alone, and blanking keeps every offset.
const blank = (text: string, pattern: RegExp): string => text.replace(pattern, (hit) => " ".repeat(hit.length));

const refs = (text: string): MentionRef[] => {
  const plain = blank(text, CODE);
  return REFS.flatMap(({ kind, pattern }) =>
    [...plain.matchAll(pattern)].map((hit) => ({
      start: hit.index,
      end: hit.index + hit[0].length,
      kind,
      title: hit[1] ?? "",
      id: hit[2] ?? "",
    })),
  ).toSorted((a, b) => a.start - b.start);
};

// A title can hold an @word, so a ref is blanked first and never reads as a handle.
const of = (text: string): Handle[] => {
  let plain = blank(text, CODE);
  for (const { pattern } of REFS) plain = blank(plain, pattern);
  return [...plain.matchAll(HANDLE)].map((hit) => ({
    start: hit.index,
    end: hit.index + hit[0].length,
    word: hit[1] ?? "",
  }));
};

const titled = (text: string): string => {
  let out = text;
  for (const { start, end, title } of refs(text).toReversed()) out = `${out.slice(0, start)}${title}${out.slice(end)}`;
  return out;
};

export const Handles = { of, refs, titled };

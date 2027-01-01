import { filled } from "./filled.ts";
import { Spans, type Span } from "./spans.ts";

export interface Handle extends Span {
  word: string;
}

export type NameOf = (key: string) => string | undefined;

export type RefKind = "conversation" | "ticket";

export interface MentionRef extends Span {
  kind: RefKind;
  title: string;
  id: string;
}

export interface ConversationRef extends Span {
  key: string;
  name?: string;
}

// The @ keeps a short git hash in prose from reading as a conversation.
const CONVERSATION = /(?<![\w@])@(?:([^@()\n]{1,120}?) \(([0-9a-f]{8})\)|([0-9a-f]{8}))(?![\w-])/g;
// A name followed by a slash is a scoped package or a path, and the lookahead stops it backing off to a shorter name.
const HANDLE = /(?<![\p{L}\p{N}_@./-])@([\p{L}\p{N}_-]+)(?![\p{L}\p{N}_/-])/gu;
// An agent's key as a tag, as the whole of a code span, or bare, where no path, link or longer word holds it.
const KEYED =
  /:tag\{agent="(?<tag>[^"\n]+)"\}|```[\s\S]*?(?:```|$)|`(?<code>[0-9a-f]{8})`|`[^`\n]*`|(?<![\w/#.:=@-])(?<bare>[0-9a-f]{8})(?![\w/=-])/g;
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
    Spans.of(plain, pattern).map(({ hit, ...span }) => ({ ...span, kind, title: hit[1] ?? "", id: hit[2] ?? "" })),
  ).toSorted((a, b) => a.start - b.start);
};

// A title can hold an @word, so a ref is blanked first and never reads as a handle.
const of = (text: string): Handle[] => {
  let plain = blank(text, CODE);
  for (const { pattern } of REFS) plain = blank(plain, pattern);
  return Spans.of(plain, HANDLE).map(({ hit, ...span }) => ({ ...span, word: hit[1] ?? "" }));
};

const titled = (text: string): string => {
  let out = text;
  for (const { start, end, title } of refs(text).toReversed()) out = `${out.slice(0, start)}${title}${out.slice(end)}`;
  return out;
};

const conversations = (text: string): ConversationRef[] =>
  Spans.of(text, CONVERSATION).map(({ hit, ...span }) => ({
    ...span,
    key: hit[2] ?? hit[3] ?? "",
    ...filled({ name: hit[1] }),
  }));

/** The text as words alone, where no tag can be drawn: an agent's key reads as its name, if `nameOf` knows it. */
const named = (text: string, nameOf: NameOf = () => undefined): string =>
  Spans.cut({
    text,
    spans: conversations(text),
    partOf: ({ key, name }, raw) => name ?? nameOf(key) ?? raw,
    wordsOf: (words) => words,
  })
    .join("")
    .replace(KEYED, (raw, ...found) => {
      const { bare, code, tag }: Partial<Record<string, string>> = found.at(-1);
      const key = tag ?? code ?? bare;
      return (key && nameOf(key)) || (tag ?? raw);
    });

export const Handles = { ALL: "all", USER: "user", conversations, named, of, refs, titled };

import { MessagePieces } from "~~/shared/utils/conversation/message/pieces.ts";
import { QuoteNotes, type QuoteNote } from "~~/shared/utils/quote";

export interface SentRow {
  kind: "lead" | "quote" | "note" | "more" | "after" | "answer" | "attached";
  spot?: string;
  text: string;
}

export interface SentOptions {
  isWhole: boolean;
  spotOf: (quote: string) => string | undefined;
}

const SHOWN = 2;

const saidOf = (kind: "lead" | "note" | "after" | "answer", text: string): SentRow[] =>
  MessagePieces.of(text, { isTyped: true }).map((piece) => ({
    kind: piece.kind === "words" ? kind : "attached",
    text: piece.text,
  }));

const notesOf = (notes: QuoteNote[], { spotOf }: SentOptions): SentRow[] =>
  notes.flatMap(({ note, quote }): SentRow[] => [
    { kind: "quote", text: quote, ...filled({ spot: spotOf(quote) }) },
    ...saidOf("note", note),
  ]);

/** The rows of a message the user sent: what they quote, what they say, and a table or longer code whole. */
const of = (text: string, options: SentOptions): SentRow[] => {
  const { after, lead, notes } = QuoteNotes.parse(text);
  const isFolded = notes.length > SHOWN;
  return [
    ...saidOf("lead", lead),
    ...notesOf(isFolded && !options.isWhole ? notes.slice(0, SHOWN) : notes, options),
    ...(isFolded ? [{ kind: "more" as const, text: options.isWhole ? "Show less" : "Show more" }] : []),
    ...saidOf(notes.at(-1)?.note ? "after" : "answer", after),
  ];
};

export const SentRows = { of };

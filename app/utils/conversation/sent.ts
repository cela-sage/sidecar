import { MessagePieces } from "~~/shared/utils/conversation/message/pieces.ts";
import { QuoteNotes, type QuoteNote } from "~~/shared/utils/quote";

export interface SentRow {
  kind: "lead" | "quote" | "note" | "more" | "after" | "answer";
  spot?: string;
  text: string;
}

export type SentPiece = { kind: "attached"; text: string } | { kind: "rows"; rows: SentRow[] };

export interface SentOptions {
  isWhole: boolean;
  spotOf: (quote: string) => string | undefined;
}

type SentItem = SentRow | { kind: "attached"; text: string };

const SHOWN = 2;

const saidOf = (kind: "lead" | "note" | "after" | "answer", text: string): SentItem[] =>
  MessagePieces.of(text, { isTyped: true }).map((piece) => ({
    kind: piece.kind === "words" ? kind : "attached",
    text: piece.text,
  }));

const notesOf = (notes: QuoteNote[], { spotOf }: SentOptions): SentItem[] =>
  notes.flatMap(({ note, quote }): SentItem[] => [
    { kind: "quote", text: quote, ...filled({ spot: spotOf(quote) }) },
    ...saidOf("note", note),
  ]);

const itemsOf = (text: string, options: SentOptions): SentItem[] => {
  const { after, lead, notes } = QuoteNotes.parse(text);
  const isFolded = notes.length > SHOWN;
  return [
    ...saidOf("lead", lead),
    ...notesOf(isFolded && !options.isWhole ? notes.slice(0, SHOWN) : notes, options),
    ...(isFolded ? [{ kind: "more" as const, text: options.isWhole ? "Show less" : "Show more" }] : []),
    ...saidOf(notes.at(-1)?.note ? "after" : "answer", after),
  ];
};

/** The bubbles of a message the user sent: what they quote and say in one, until a table or longer code takes its own. */
const of = (text: string, options: SentOptions): SentPiece[] => {
  const pieces: SentPiece[] = [];
  for (const item of itemsOf(text, options)) {
    const last = pieces.at(-1);
    if (item.kind === "attached") pieces.push(item);
    else if (last?.kind === "rows") last.rows.push(item);
    else pieces.push({ kind: "rows", rows: [item] });
  }
  return pieces;
};

const wordsOf = (piece: SentPiece): string => {
  if (piece.kind === "attached") return piece.text;
  return piece.rows
    .filter(({ kind }) => kind !== "quote" && kind !== "more")
    .map(({ text }) => text)
    .join("\n\n");
};

export const SentPieces = { of, wordsOf };

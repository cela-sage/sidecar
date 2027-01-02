const rowsOf = (text: string): string[] => text.split("\n").map((row) => row.trim());

const pieceOf = (quoted: string): string[] => rowsOf(quoted.replace(/^(?:[^\S\n]*\n)+|\s+$/g, ""));

/** The lines a text starts on in a file, however far in either of them stands. */
const startsOf = (text: string, quoted: string): number[] => {
  const rows = rowsOf(text);
  const asked = pieceOf(quoted);
  return rows.flatMap((_, at) => (asked.every((row, by) => rows[at + by] === row) ? at + 1 : []));
};

const countOf = (quoted: string): number => pieceOf(quoted).length;

export const QuoteLines = { countOf, startsOf };

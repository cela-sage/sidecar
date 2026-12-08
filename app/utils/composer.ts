export interface QuoteNote {
  source: string;
  quote: string;
  note: string;
}

export interface QuoteNotesRead {
  lead: string;
  notes: QuoteNote[];
  after: string;
}

const SOURCE = /^About .+:$/;
const QUOTED = /^>(?: |$)/;
const RULE = "---";

const quoted = (quote: string): string =>
  quote
    .split("\n")
    .map((line) => (line.trim() ? `> ${line}` : ">"))
    .join("\n");

const textOf = (notes: QuoteNote[], after = ""): string => {
  const pairs = notes
    .map(({ source, quote, note }) => [`${source}\n${quoted(quote)}`, note.trim()].filter(Boolean).join("\n\n"))
    .join("\n\n");
  return [pairs, after.trim()].filter(Boolean).join(`\n\n${RULE}\n\n`);
};

const isRule = (lines: string[], at: number): boolean =>
  lines[at] === RULE && lines[at - 1] === "" && lines[at + 1] === "";

const parse = (text: string): QuoteNotesRead => {
  const lines = text.split("\n");
  const words = (from: number, to = lines.length): string => lines.slice(from, to).join("\n").trim();
  const starts = lines.flatMap((line, at) => (SOURCE.test(line) && QUOTED.test(lines[at + 1] ?? "") ? [at] : []));
  const last = starts.at(-1) ?? lines.length;
  const rule = lines.findLastIndex((_, at) => at > last && isRule(lines, at));
  const end = rule < 0 ? lines.length : rule;
  const notes = starts.map((start, at): QuoteNote => {
    const body = lines.slice(start + 1, starts[at + 1] ?? end);
    const cut = body.findIndex((line) => !QUOTED.test(line));
    const quote = cut < 0 ? body : body.slice(0, cut);
    return {
      source: lines[start] ?? "",
      quote: quote.map((line) => line.replace(QUOTED, "")).join("\n"),
      note: cut < 0 ? "" : body.slice(cut).join("\n").trim(),
    };
  });
  return { lead: words(0, starts[0]), notes, after: rule < 0 ? "" : words(rule + 1) };
};

export const QuoteNotes = { parse, textOf };

export interface RuleHead {
  head: string;
  name: string;
  /** What stands on the head's own line after it. */
  rest: string;
}

/** `kept` is what an editor of lines has no line for: code, a table or a comment. */
export type RuleChunk = { at: number; raw: string } & (
  ({ kind: "head" } & RuleHead) | { kind: "item" | "kept" | "text" }
);

const HEADING = /^#{1,6}\s+(.+?):?\s*$/;
const LABEL = /^(\*\*([^*:]+)(?::\*\*|\*\*:))(.*)$/;
const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;
const TABLE = /^\s*\|/;
const FENCE = /^\s*(```|~~~)/;
const COMMENT = { closes: /-->/, opens: /^\s*<!--/ };

const headOf = (line: string): RuleHead | undefined => {
  const [, head, name, rest = ""] = LABEL.exec(line) ?? [];
  if (head && name) return { head, name: name.trim(), rest: rest.trim() };
  const [heading, title] = HEADING.exec(line) ?? [];
  return heading && title ? { head: heading.trim(), name: title, rest: "" } : undefined;
};

const isKept = (line: string): boolean => [COMMENT.opens, FENCE, TABLE].some((opens) => opens.test(line));

const chunkOf = (raw: string, at: number): RuleChunk => {
  if (isKept(raw)) return { at, kind: "kept", raw };
  const head = headOf(raw);
  if (head) return { at, kind: "head", raw, ...head };
  return { at, kind: BULLET.test(raw) ? "item" : "text", raw };
};

const isClosed = (raw: string): boolean => {
  if (COMMENT.opens.test(raw)) return COMMENT.closes.test(raw);
  const [, fence] = FENCE.exec(raw) ?? [];
  return (
    !fence ||
    raw
      .split("\n")
      .slice(1)
      .some((line) => line.trim() === fence)
  );
};

const runsOn = ({ kind, raw }: RuleChunk, line: string): boolean => {
  if (kind === "kept") return !isClosed(raw) || (TABLE.test(raw) && TABLE.test(line));
  return kind !== "head" && !!line.trim() && chunkOf(line, 0).kind === "text";
};

/** A rule file cut into its heads, its list items, its paragraphs and what is neither. */
const of = (text: string): RuleChunk[] => {
  const chunks: RuleChunk[] = [];
  let open: RuleChunk | undefined;
  for (const [at, line] of text.split("\n").entries()) {
    if (open && runsOn(open, line)) open.raw += `\n${line}`;
    else {
      open = line.trim() ? chunkOf(line, at) : undefined;
      if (open) chunks.push(open);
    }
  }
  return chunks;
};

const wordsOf = (raw: string): string =>
  raw
    .replace(BULLET, "")
    .split("\n")
    .map((line) => line.trim())
    .join(" ");

export const RuleChunks = { of, wordsOf };

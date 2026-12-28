import { type Schema, Slice } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";
import { saidBy } from "./flat.ts";
import { readPlain, readPrompt } from "./read.ts";
import { writePrompt } from "./write.ts";

export interface PromptPasted {
  isAsIs: boolean;
  schema: Schema;
  text: string;
}

const HEADINGS = "h1, h2, h3, h4, h5, h6";
// Google Docs wraps all it copies in a bold tag that says it is not bold.
const UNBOLD = 'b[style*="font-weight:normal"]';

// Between its lines, an empty one is a bare break.
const EMPTY = "p ~ br:not(:last-child)";

const lineOf = (text: string): HTMLElement => {
  const line = document.createElement("p");
  line.textContent = text;
  return line;
};

const cellOf = ({ textContent }: HTMLTableCellElement): string =>
  (textContent ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .replaceAll("|", String.raw`\|`);

const rowsOf = ({ rows }: HTMLTableElement): string[] => {
  const [head, ...rest] = [...rows].map((row) => `| ${[...row.cells].map(cellOf).join(" | ")} |`);
  const cells = rows[0]?.cells.length ?? 0;
  return head ? [head, `| ${Array.from({ length: cells }, () => "---").join(" | ")} |`, ...rest] : [];
};

const boldOf = (heading: Element): HTMLElement => {
  const strong = document.createElement("strong");
  strong.append(...heading.childNodes);
  const line = document.createElement("p");
  line.append(strong);
  return line;
};

/** A copied page as the prompt can hold it: a heading becomes a bold line, a table the lines Markdown writes it in. */
const html = (from: string): string => {
  const { body } = new DOMParser().parseFromString(from, "text/html");
  for (const one of body.querySelectorAll(UNBOLD)) one.replaceWith(...one.childNodes);
  for (const one of body.querySelectorAll(EMPTY)) one.replaceWith(lineOf(""));
  for (const one of body.querySelectorAll(HEADINGS)) one.replaceWith(boldOf(one));
  for (const one of body.querySelectorAll("table"))
    if ([...one.rows].some(({ cells }) => cells.length > 1)) one.replaceWith(...rowsOf(one).map(lineOf));
  return body.innerHTML;
};

const slice = ({ isAsIs, schema, text }: PromptPasted): Slice =>
  Slice.maxOpen(schema.nodeFromJSON(isAsIs ? readPlain(text) : readPrompt(text)).content);

// A line copied from VS Code comes with its colours, which would make a block of code of a single name.
const isCopiedLine = ({ clipboardData }: ClipboardEvent): boolean =>
  !!clipboardData?.getData("vscode-editor-data") && !clipboardData.getData("text/plain").includes("\n");

/** What the prompt hands to another app: words out of one line as they read, and whole lines as markdown. */
const copied = ({ content }: Slice, { selection: { $from, $to } }: EditorState): string =>
  $from.sameParent($to) ? content.textBetween(0, content.size, "\n", saidBy) : writePrompt(content.content);

export const PromptPaste = { copied, html, isCopiedLine, slice };

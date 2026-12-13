import {
  Mark,
  Node,
  mergeAttributes,
  type AnyExtension,
  type JSONContent,
  type MarkdownLexerConfiguration,
  type MarkdownToken,
  type MarkdownTokenizer,
} from "@tiptap/core";
import CodeBlock from "@tiptap/extension-code-block";
import Image from "@tiptap/extension-image";
import { Markdown, MarkdownManager } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";

export const BlockTone = ["error", "warning", "success", "info", "accent"] as const;
export type BlockTone = (typeof BlockTone)[number];

const TONED = /^\[([^\]\n]+)\]\{\.tone-(error|warning|success|info|accent)\}/;
const TONED_AHEAD = /\[[^\]\n]+\]\{\.tone-/;
const COLUMNS = /^::columns[ \t]*\n([\s\S]*?)\n::[ \t]*(?:\n|$)/;
const COLUMN = /:::column[ \t]*\n([\s\S]*?)\n:::[ \t]*(?:\n|$)/g;

type Read = (src: string, lexer: MarkdownLexerConfiguration) => MarkdownToken | undefined;

const reading =
  (read: Read): MarkdownTokenizer["tokenize"] =>
  (...[src, , lexer]) =>
    read(src, lexer);

const ToneMark = Mark.create({
  name: "tone",
  addAttributes() {
    return {
      tone: {
        default: "accent",
        parseHTML: (element) => element.getAttribute("data-tone"),
        renderHTML: ({ tone }) => ({ "data-tone": String(tone) }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-tone]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
  markdownTokenizer: {
    name: "tone",
    level: "inline",
    start: (src) => src.search(TONED_AHEAD),
    tokenize: reading((src, lexer) => {
      const [raw, text, tone] = TONED.exec(src) ?? [];
      return raw && text ? { type: "tone", raw, text, tone, tokens: lexer.inlineTokens(text) } : undefined;
    }),
  },
  parseMarkdown: (token, helpers) =>
    helpers.applyMark("tone", helpers.parseInline(token.tokens ?? []), { tone: token.tone }),
  renderMarkdown: (node, helpers) => `[${helpers.renderChildren(node)}]{.tone-${node.attrs?.tone ?? "accent"}}`,
});

const Column = Node.create({
  name: "column",
  content: "block+",
  isolating: true,
  parseHTML() {
    return [{ tag: "div[data-column]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-column": "" }), 0];
  },
  renderMarkdown: (node, helpers) => `:::column\n${helpers.renderChildren(node.content ?? [], "\n\n")}\n:::`,
});

const Columns = Node.create({
  name: "columns",
  group: "block",
  content: "column{2,3}",
  isolating: true,
  parseHTML() {
    return [{ tag: "div[data-columns]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-columns": "" }), 0];
  },
  markdownTokenizer: {
    name: "columns",
    level: "block",
    start: (src) => src.search(/(?<=\n)::columns/),
    tokenize: reading((src, lexer) => {
      const [raw, inner] = COLUMNS.exec(src) ?? [];
      if (!raw || !inner) return undefined;
      const columns = [...inner.matchAll(COLUMN)].map(([, text = ""]) => ({
        type: "column",
        raw: text,
        tokens: lexer.blockTokens(text),
      }));
      return columns.length > 1 ? { type: "columns", raw, tokens: columns } : undefined;
    }),
  },
  parseMarkdown: (token, helpers) =>
    helpers.createNode(
      "columns",
      {},
      (token.tokens ?? []).map((column) => {
        const blocks = helpers.parseChildren(column.tokens ?? []);
        return helpers.createNode("column", {}, blocks.length ? blocks : [helpers.createNode("paragraph")]);
      }),
    ),
  renderMarkdown: (node, helpers) => `::columns\n${helpers.renderChildren(node.content ?? [], "\n")}\n::`,
});

const columnsOf = (count: number): JSONContent => ({
  type: "columns",
  content: Array.from({ length: count }, () => ({ type: "column", content: [{ type: "paragraph" }] })),
});

const OWN: AnyExtension[] = [Image, ToneMark, Column, Columns, Markdown];

const extensions = (fence: AnyExtension = CodeBlock): AnyExtension[] => [
  StarterKit.configure({ codeBlock: false }),
  fence,
  ...OWN,
];

let held: MarkdownManager | undefined;

const manager = (): MarkdownManager => (held ??= new MarkdownManager({ extensions: extensions() }));

const normal = (markdown: string): string =>
  markdown
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, "").replace(/^(\s*)[*+] /, "$1- "))
    .join("\n")
    .replace(/(^|[^\w\\])__(?=\S)([^_\n]+?)__(?!\w)/gm, "$1**$2**")
    .replace(/(^|[^\w\\])_(?=\S)([^_\n]+?)_(?!\w)/gm, "$1*$2*")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

// Blocks write a description back as Markdown, so one that would come back changed stays with the source editor.
const isFaithful = (markdown: string): boolean => {
  try {
    return normal(manager().serialize(manager().parse(markdown))) === normal(markdown);
  } catch {
    return false;
  }
};

export const TicketBlocks = { columnsOf, extensions, isFaithful };

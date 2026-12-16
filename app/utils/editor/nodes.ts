import {
  Mark,
  Node,
  getSchema,
  mergeAttributes,
  type AnyExtension,
  type MarkdownLexerConfiguration,
  type MarkdownToken,
  type MarkdownTokenizer,
} from "@tiptap/core";
import CodeBlock from "@tiptap/extension-code-block";
import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Markdown, MarkdownManager } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import type { Codec } from "./blocks.ts";
import { EditorComponents } from "./components.ts";
import { Proposal } from "./proposal.ts";
import { Callout } from "./callout.ts";
import { Literal } from "./literal.ts";
import { PathBreaks } from "./path-breaks.ts";
import { SourceBlock } from "./source-block.ts";
import { Toggle } from "./toggle.ts";

export const BlockTone = ["error", "warning", "success", "info", "accent"] as const;
export type BlockTone = (typeof BlockTone)[number];

const TONED = /^\[([^\]\n]+)\]\{\.tone-(error|warning|success|info|accent)\}/;
const TONED_AHEAD = /\[[^\]\n]+\]\{\.tone-/;
const COLUMNS = /^::columns[ \t]*\n([\s\S]*?)\n::[ \t]*(?:\n|$)/;
const COLUMN = /:::column[ \t]*\n([\s\S]*?)\n:::[ \t]*(?:\n|$)/g;
const MOST_COLUMNS = 3;
const MARKDOWN_LINK = /^(?:https?:\/\/|www\.)|@/i;

type Read = (src: string, lexer: MarkdownLexerConfiguration) => MarkdownToken | undefined;

const reading =
  (read: Read): MarkdownTokenizer["tokenize"] =>
  (...[src, , lexer]) =>
    read(src, lexer);

// The chat draws each block inside ::columns as one column, while the editor's own columns wrap each in :::column.
const columnsOf = (inner: string, lexer: MarkdownLexerConfiguration): { form: string; columns: MarkdownToken[] } => {
  const wrapped = [...inner.matchAll(COLUMN)].map(([, text = ""]) => ({
    type: "column",
    raw: text,
    tokens: lexer.blockTokens(text),
  }));
  if (wrapped.length) return { form: "column", columns: wrapped };
  const bare = lexer
    .blockTokens(inner)
    .filter(({ type }) => type !== "space")
    .map((token) => ({ type: "column", raw: token.raw, tokens: [token] }));
  return { form: "bare", columns: bare };
};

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
  content: `column{2,${MOST_COLUMNS}}`,
  isolating: true,
  addAttributes() {
    return { form: { default: "column", rendered: false } };
  },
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
      const { columns, form } = columnsOf(inner, lexer);
      return columns.length > 1 && columns.length <= MOST_COLUMNS
        ? { type: "columns", raw, form, tokens: columns }
        : undefined;
    }),
  },
  parseMarkdown: (token, helpers) =>
    helpers.createNode(
      "columns",
      { form: token.form },
      (token.tokens ?? []).map((column) => {
        const blocks = helpers.parseChildren(column.tokens ?? []);
        return helpers.createNode("column", {}, blocks.length ? blocks : [helpers.createNode("paragraph")]);
      }),
    ),
  // A bare column holds one block, so columns read bare are written bare until a column holds more.
  renderMarkdown: (node, helpers) => {
    const columns = node.content ?? [];
    const bare = node.attrs?.form === "bare" && columns.every(({ content }) => content?.length === 1);
    const inner = bare
      ? columns.map(({ content = [] }) => helpers.renderChildren(content, "\n\n")).join("\n\n")
      : helpers.renderChildren(columns, "\n");
    return `::columns\n${inner}\n::`;
  },
});

const OWN: AnyExtension[] = [
  Image,
  PathBreaks,
  ToneMark,
  Literal,
  Column,
  Columns,
  TableRow,
  TableHeader,
  TableCell,
  TaskList,
  ...EditorComponents.marks,
  SourceBlock,
  Markdown,
];

const toDo = TaskItem.configure({ nested: true });

interface Views {
  card?: AnyExtension;
  fence?: AnyExtension;
  proposal?: AnyExtension;
  state?: AnyExtension;
  table?: AnyExtension;
  tag?: AnyExtension;
  toDo?: AnyExtension;
  toggle?: AnyExtension;
  callout?: AnyExtension;
}

// linkify takes any word ending on a top-level domain for a link, CLAUDE.md included, so a typed word links only where Markdown reads one.
const extensions = (views: Views = {}): AnyExtension[] => [
  StarterKit.configure({
    code: { HTMLAttributes: { spellcheck: "false" } },
    codeBlock: false,
    link: { shouldAutoLink: (url) => MARKDOWN_LINK.test(url) },
  }),
  views.fence ?? CodeBlock,
  views.proposal ?? Proposal,
  views.table ?? Table,
  views.toDo ?? toDo,
  views.toggle ?? Toggle,
  views.callout ?? Callout,
  views.card ?? EditorComponents.Card,
  views.state ?? EditorComponents.State,
  views.tag ?? EditorComponents.Tag,
  ...OWN,
];

let held: Codec | undefined;

const codec = (): Codec =>
  (held ??= { markdown: new MarkdownManager({ extensions: extensions() }), schema: getSchema(extensions()) });

export const EditorNodes = { codec, extensions, toDo };

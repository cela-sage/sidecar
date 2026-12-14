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
import { Proposal } from "./proposal.ts";
import { Callout } from "./callout.ts";
import { Literal } from "./literal.ts";
import { SourceBlock } from "./source-block.ts";
import { Toggle } from "./toggle.ts";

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

const OWN: AnyExtension[] = [
  Image,
  ToneMark,
  Literal,
  Column,
  Columns,
  TableRow,
  TableHeader,
  TableCell,
  TaskList,
  SourceBlock,
  Markdown,
];

const toDo = TaskItem.configure({ nested: true });

interface Views {
  fence?: AnyExtension;
  proposal?: AnyExtension;
  table?: AnyExtension;
  toDo?: AnyExtension;
  toggle?: AnyExtension;
  callout?: AnyExtension;
}

const extensions = (views: Views = {}): AnyExtension[] => [
  StarterKit.configure({ codeBlock: false }),
  views.fence ?? CodeBlock,
  views.proposal ?? Proposal,
  views.table ?? Table,
  views.toDo ?? toDo,
  views.toggle ?? Toggle,
  views.callout ?? Callout,
  ...OWN,
];

let held: Codec | undefined;

const codec = (): Codec =>
  (held ??= { markdown: new MarkdownManager({ extensions: extensions() }), schema: getSchema(extensions()) });

export const EditorNodes = { codec, extensions, toDo };

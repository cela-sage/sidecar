import { CommandManager, type ChainedCommands, type Editor, type JSONContent, type Range } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { InkRegistry, type InkName } from "../../../shared/utils/markdown/index.ts";
import { SourceBlock } from "./source-block.ts";

export interface EditorKind {
  name: InkName;
  tag?: string;
}

export interface EditorInsert {
  kind: EditorKind;
  range?: Range;
}

export type EditorMark = "bold" | "italic" | "strike" | "code" | "link";

export interface EditorMarking {
  mark: EditorMark;
  href?: string;
}

interface Maker {
  is: (node: ProseNode) => boolean;
  tags?: readonly string[];
  tagOf?: (node: ProseNode) => string;
  turn?: (chain: ChainedCommands, tag?: string) => ChainedCommands;
  content?: (editor: Editor) => JSONContent | undefined;
}

type Level = 1 | 2 | 3;

const LEVEL: Partial<Record<string, Level>> = { h1: 1, h2: 2, h3: 3 };

const typed =
  (...names: string[]) =>
  (node: ProseNode): boolean =>
    names.includes(node.type.name);

const fenced =
  (language: string) =>
  (node: ProseNode): boolean =>
    node.type.name === "codeBlock" && node.attrs.language === language;

const drawing = (language: string): Maker => ({
  is: fenced(language),
  turn: (chain) => chain.setCodeBlock({ language }),
});

const column: JSONContent = { type: "column", content: [{ type: "paragraph" }] };

const row = (cell: "tableCell" | "tableHeader"): JSONContent => ({
  type: "tableRow",
  content: [cell, cell].map((type) => ({ type, content: [{ type: "paragraph" }] })),
});

const DRAWN = new Set<unknown>(["mermaid", "svg", "html"]);

const previewOf = (name: InkName): string => InkRegistry.of(name)?.example ?? "";

const sourced = ({ name, type }: { name: InkName; type: string }): JSONContent | undefined => {
  const text = previewOf(name);
  return text ? { type, attrs: { kind: name }, content: [{ type: "text", text }] } : undefined;
};

const carded = (name: InkName): Maker => ({
  is: (node) => node.type.name === "card" && node.attrs.kind === name,
  content: () => sourced({ name, type: "card" }),
});

const firstOf = (json: JSONContent | undefined, name: string): JSONContent | undefined => {
  if (!json || json.type === name || json.marks?.some((one) => one.type === name)) return json;
  return (json.content ?? []).map((child) => firstOf(child, name)).find(Boolean);
};

// An inline entry's preview may hold several, such as a ticket tag and an agent tag, and a slash inserts the first.
const inlined = (name: InkName): Maker => ({
  is: typed(name),
  content: (editor) => firstOf(editor.markdown?.parse(previewOf(name)), name),
});

// A node the blocks task builds adds its maker here, and an entry with none inserts its comark as a source block.
const MAKERS: { [Name in InkName]?: Maker } = {
  paragraph: { is: typed("paragraph"), turn: (chain) => chain.setParagraph() },
  heading: {
    is: typed("heading"),
    tags: ["h1", "h2", "h3"],
    tagOf: (node) => `h${node.attrs.level}`,
    turn: (chain, tag = "h1") => chain.setHeading({ level: LEVEL[tag] ?? 1 }),
  },
  list: {
    is: typed("bulletList", "orderedList"),
    tags: ["ul", "ol"],
    tagOf: (node) => (node.type.name === "orderedList" ? "ol" : "ul"),
    turn: (chain, tag) => (tag === "ol" ? chain.toggleOrderedList() : chain.toggleBulletList()),
  },
  "to-do": { is: typed("taskList"), turn: (chain) => chain.toggleTaskList() },
  toggle: { is: typed("toggle"), turn: (chain) => chain.setToggle() },
  callout: { is: typed("callout"), turn: (chain) => chain.wrapIn("callout") },
  quote: { is: typed("blockquote"), turn: (chain) => chain.setBlockquote() },
  code: {
    is: (node) => node.type.name === "codeBlock" && !DRAWN.has(node.attrs.language),
    turn: (chain) => chain.setCodeBlock(),
  },
  table: { is: typed("table"), content: () => ({ type: "table", content: [row("tableHeader"), row("tableCell")] }) },
  columns: { is: typed("columns"), content: () => ({ type: "columns", content: [column, column] }) },
  ticket: carded("ticket"),
  agent: carded("agent"),
  brief: carded("brief"),
  diff: {
    is: (node) => node.type.name === "codeBlock" && String(node.attrs.language).startsWith("diff "),
    content: (editor) => editor.markdown?.parse(previewOf("diff")).content?.[0],
  },
  files: carded("files"),
  terminal: carded("terminal"),
  timeline: carded("timeline"),
  tool: carded("tool"),
  tag: inlined("tag"),
  badge: inlined("badge"),
  state: inlined("state"),
  key: inlined("key"),
  command: inlined("command"),
  divider: { is: typed("horizontalRule"), content: () => ({ type: "horizontalRule" }) },
  mermaid: drawing("mermaid"),
  svg: drawing("svg"),
  html: drawing("html"),
};

const makerOf = ({ name }: EditorKind): Maker | undefined => MAKERS[name];

const tagsOf = (name: InkName): readonly (string | undefined)[] => MAKERS[name]?.tags ?? [undefined];

const canTurn = (kind: EditorKind): boolean => !!makerOf(kind)?.turn;

const isHeld = (name: InkName): boolean => !!MAKERS[name] || InkRegistry.entries[name].form !== "inline";

const insert = (editor: Editor, { kind, range }: EditorInsert): boolean => {
  const maker = makerOf(kind);
  const chain = editor.chain().focus();
  if (range) chain.deleteRange(range);
  if (maker?.turn) return maker.turn(chain, kind.tag).run();
  const content = maker?.content?.(editor) ?? sourced({ name: kind.name, type: SourceBlock.name });
  return !!content && chain.insertContent(content).run();
};

const turning = (chain: ChainedCommands, kind: EditorKind): ChainedCommands | undefined => {
  const turn = makerOf(kind)?.turn;
  return turn && turn(chain.clearNodes(), kind.tag);
};

const turn = (editor: Editor, kind: EditorKind): boolean => !!turning(editor.chain().focus(), kind)?.run();

// The blocks around the selection are read from the outside in, so a list item reads as its list, and a source block has no kind.
const kindOf = (editor: Editor): EditorKind | undefined => {
  const { $from } = editor.state.selection;
  for (let depth = 1; depth <= $from.depth; depth++) {
    const node = $from.node(depth);
    for (const name of InkRegistry.names) {
      const maker = MAKERS[name];
      if (maker?.turn && maker.is(node)) return { name, tag: maker.tagOf?.(node) };
    }
  }
  return undefined;
};

const blockAt = (doc: ProseNode, { pos, maker }: { pos: number; maker: Maker }): ProseNode | undefined => {
  const $at = doc.resolve(pos);
  for (let depth = $at.depth; depth > 0; depth--) if (maker.is($at.node(depth))) return $at.node(depth);
  return $at.node(1);
};

// A chain started on its own transaction applies its steps but never dispatches, so the preview is the real turn.
const turnedOf = (editor: Editor, kind: EditorKind): string | undefined => {
  const maker = makerOf(kind);
  const { state } = editor;
  const tr = state.tr;
  const chain = new CommandManager({ editor, state }).createChain(tr);
  if (!maker || !turning(chain, kind)?.run()) return undefined;
  const block = blockAt(tr.doc, { maker, pos: tr.mapping.map(state.selection.from) });
  return block && editor.markdown?.serialize({ type: "doc", content: [block.toJSON()] });
};

const MARKS: Record<EditorMark, (chain: ChainedCommands, href?: string) => ChainedCommands> = {
  bold: (chain) => chain.toggleBold(),
  italic: (chain) => chain.toggleItalic(),
  strike: (chain) => chain.toggleStrike(),
  code: (chain) => chain.toggleCode(),
  link: (chain, href) =>
    href ? chain.extendMarkRange("link").setLink({ href }) : chain.extendMarkRange("link").unsetLink(),
};

const mark = (editor: Editor, { mark: name, href }: EditorMarking): boolean =>
  MARKS[name](editor.chain().focus(), href).run();

const marks = (editor: Editor): Record<EditorMark, boolean> => ({
  bold: editor.isActive("bold"),
  italic: editor.isActive("italic"),
  strike: editor.isActive("strike"),
  code: editor.isActive("code"),
  link: editor.isActive("link"),
});

const hrefOf = (editor: Editor): string => String(editor.getAttributes("link").href ?? "");

export const EditorCommand = { canTurn, hrefOf, insert, isHeld, kindOf, mark, marks, tagsOf, turn, turnedOf };

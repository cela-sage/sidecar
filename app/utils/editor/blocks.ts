import type { JSONContent } from "@tiptap/core";
import type { MarkdownManager } from "@tiptap/markdown";
import type { NodeType, Node as ProseNode, Schema } from "@tiptap/pm/model";
import { TicketSource } from "../../../shared/utils/ticket.ts";
import { SourceBlock } from "./source-block.ts";

export interface Codec {
  markdown: MarkdownManager;
  schema: Schema;
}

export interface Block {
  from: number;
  to: number;
  node: ProseNode;
}

export interface Opened {
  blocks: Block[];
  start: number;
  text: string;
}

interface Segment {
  from: number;
  to: number;
  token: Lexed;
}

interface Reading {
  codec: Codec;
  text: string;
}

interface Lexed {
  items?: Lexed[];
  raw: string;
  task?: boolean;
  tokens?: Lexed[];
  type: string;
}

const UNHELD: Partial<Record<string, string>> = { html: "html", table: "table" };

const unheld = (token: Lexed): string | undefined =>
  UNHELD[token.type] ??
  (token.task ? "to-do" : [...(token.tokens ?? []), ...(token.items ?? [])].map(unheld).find(Boolean));

// A link definition is read across the whole file, so a block read alone would lose its links.
const segments = (text: string, { markdown }: Codec): Segment[] | undefined => {
  const { body, head } = TicketSource.split(text);
  const lexed = new markdown.instance.Lexer(markdown.instance.defaults).lex(body);
  if (Object.keys(lexed.links).length) return undefined;
  const tokens: Lexed[] = lexed;
  const found: Segment[] = [];
  let at = head.length;
  for (const token of tokens) {
    if (text.slice(at, at + token.raw.length) !== token.raw) return undefined;
    const end = at + token.raw.replace(/\n+$/, "").length;
    if (token.type !== "space") found.push({ from: at, to: end, token });
    at += token.raw.length;
  }
  return at === head.length + body.length ? found : undefined;
};

const richNode = (raw: string, { markdown, schema }: Codec): ProseNode | undefined => {
  try {
    const [json, ...more] = markdown.parse(raw).content ?? [];
    if (!json || more.length) return undefined;
    const node = schema.nodeFromJSON(json);
    const [back, ...extra] =
      markdown.parse(markdown.serialize({ type: "doc", content: [node.toJSON()] })).content ?? [];
    return back && !extra.length && schema.nodeFromJSON(back).eq(node) ? node : undefined;
  } catch {
    return undefined;
  }
};

const sourceType = ({ schema }: Codec): NodeType => {
  const type = schema.nodes[SourceBlock.name];
  if (!type) throw new Error("The editor's schema has no source block");
  return type;
};

const nodeOf = ({ from, to, token }: Segment, { codec, text }: Reading): ProseNode => {
  const raw = text.slice(from, to);
  const kind = unheld(token);
  return (
    (!kind && richNode(raw, codec)) || sourceType(codec).create({ kind: kind ?? token.type }, codec.schema.text(raw))
  );
};

const open = (text: string, codec: Codec): Opened | undefined => {
  const found = segments(text, codec);
  if (!found) return undefined;
  const blocks = found.map((segment) => ({
    from: segment.from,
    to: segment.to,
    node: nodeOf(segment, { codec, text }),
  }));
  return { blocks, start: TicketSource.split(text).head.length, text };
};

const doc = ({ blocks }: Opened): JSONContent => ({
  type: "doc",
  content: blocks.length ? blocks.map(({ node }) => node.toJSON()) : [{ type: "paragraph" }],
});

export const EditorBlocks = { doc, open, segments };

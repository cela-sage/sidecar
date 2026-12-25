import type { JSONContent } from "@tiptap/core";
import type { MarkdownManager } from "@tiptap/markdown";
import type { NodeType, Node as ProseNode, Schema } from "@tiptap/pm/model";
import { Proposals, type Proposal as Pending } from "../../../../shared/utils/edit/index.ts";
import { InkRegistry } from "../../../../shared/utils/markdown/index.ts";
import { TicketSource } from "../../../../shared/utils/ticket/source.ts";
import { EditorComponents } from "../components.ts";
import { Proposal } from "../proposal.ts";
import { SourceBlock } from "./held.ts";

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

interface Lexed {
  items?: Lexed[];
  raw: string;
  task?: boolean;
  tokens?: Lexed[];
  type: string;
}

interface HeldKinds {
  component: { name: string };
  proposal: { proposal: Pending };
  token: { token: Lexed };
}

type Held = { [Kind in keyof HeldKinds]: { kind: Kind } & HeldKinds[Kind] }[keyof HeldKinds];

interface Segment {
  from: number;
  to: number;
  held: Held;
}

interface Placed {
  from: number;
  to: number;
  token: Lexed;
}

interface Cursor {
  index: number;
  placed: Placed[];
  pending: Pending[];
}

interface Grouped {
  last: number;
  segment: Segment;
}

interface Reading {
  codec: Codec;
  raw: string;
}

const UNHELD: Partial<Record<string, string>> = { html: "html" };
const OPEN = /^(:{2,})([a-z][\w-]*)/;
const INLINE = /:([a-z][\w-]*)[[{]/g;

const textOf = (token: Lexed): string =>
  token.type === "text" ? token.raw : (token.tokens ?? []).map(textOf).join("");

const hasInline = (token: Lexed): boolean =>
  [...[...(token.tokens ?? []), ...(token.items ?? [])].map(textOf).join("").matchAll(INLINE)].some(
    ([, name = ""]) => InkRegistry.of(name)?.form === "inline",
  );

const unheld = (token: Lexed): string | undefined =>
  UNHELD[token.type] ??
  (token.task ? "to-do" : [...(token.tokens ?? []), ...(token.items ?? [])].map(unheld).find(Boolean));

// A link definition is read across the whole file, so a block read alone would lose its links. A tokenizer may take the
// blank lines above its block into its raw, and the block starts after them, so a rewrite of it keeps the blank line.
const placedOf = (text: string, { markdown }: Codec): Placed[] | undefined => {
  const { body, head } = TicketSource.split(text);
  const lexed = new markdown.instance.Lexer(markdown.instance.defaults).lex(body);
  if (Object.keys(lexed.links).length) return undefined;
  const tokens: Lexed[] = lexed;
  const placed: Placed[] = [];
  let at = head.length;
  for (const token of tokens) {
    if (text.slice(at, at + token.raw.length) !== token.raw) return undefined;
    const from = at + token.raw.length - token.raw.replace(/^\n+/, "").length;
    const end = at + token.raw.replace(/\n+$/, "").length;
    if (token.type !== "space") placed.push({ from, to: end, token });
    at += token.raw.length;
  }
  return at === head.length + body.length ? placed : undefined;
};

// A component's body may hold blank lines, so the block runs to the line of its own colons, past nested ones.
const closeOf = ({ index, placed }: Cursor, colons: string): number => {
  let depth = 0;
  for (const [k, { token }] of placed.slice(index).entries()) {
    for (const line of token.raw.split("\n").slice(k ? 0 : 1)) {
      if (line.trim() === colons && !depth) return index + k;
      if (line.trim() === colons) depth--;
      else if (OPEN.exec(line)?.[1] === colons) depth++;
    }
  }
  return -1;
};

// A node that reads its own ::name block lexes it as one token of that name, and any other ::name block the registry knows
// opens as one source block, such as a ::toggle whose props the node can't read.
const componentAt = (cursor: Cursor): Grouped | undefined => {
  const first = cursor.placed[cursor.index];
  const [, colons = "", name = ""] = OPEN.exec(first?.token.raw ?? "") ?? [];
  const isRead = [name, EditorComponents.Card.name].includes(first?.token.type ?? "");
  if (!first || InkRegistry.of(name)?.form !== "block" || isRead) return undefined;
  const last = closeOf(cursor, colons);
  const end = cursor.placed[last];
  return end && { last, segment: { from: first.from, to: end.to, held: { kind: "component", name } } };
};

// An agent's pending edit spans several tokens of raw HTML and text, and reads as one block only when it ends on a token's end.
const proposalAt = ({ index, pending, placed }: Cursor): Grouped | undefined => {
  const first = placed[index];
  const proposal = first && pending.find((one) => one.from === first.from);
  const last = proposal ? placed.findIndex((one, k) => k >= index && one.to === proposal.to) : -1;
  return proposal && last >= 0
    ? { last, segment: { from: proposal.from, to: proposal.to, held: { kind: "proposal", proposal } } }
    : undefined;
};

const segments = (text: string, codec: Codec): Segment[] | undefined => {
  const placed = placedOf(text, codec);
  if (!placed) return undefined;
  const pending = Proposals.find(text);
  const found: Segment[] = [];
  let index = 0;
  while (index < placed.length) {
    const grouped = proposalAt({ index, pending, placed }) ?? componentAt({ index, pending, placed });
    const one = placed[index];
    if (grouped) found.push(grouped.segment);
    else if (one) found.push({ from: one.from, to: one.to, held: { kind: "token", token: one.token } });
    index = (grouped?.last ?? index) + 1;
  }
  return found;
};

const richNode = ({ codec: { markdown, schema }, raw }: Reading): ProseNode | undefined => {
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

const typeOf = (schema: Schema, name: string): NodeType => {
  const type = schema.nodes[name];
  if (!type) throw new Error(`The editor's schema has no ${name} node`);
  return type;
};

const sourceNode = (kind: string, { codec: { schema }, raw }: Reading): ProseNode =>
  typeOf(schema, SourceBlock.name).create({ kind }, schema.text(raw));

const MAKERS: { [Kind in keyof HeldKinds]: (held: HeldKinds[Kind], reading: Reading) => ProseNode } = {
  component: ({ name }, reading) => sourceNode(name, reading),
  proposal: ({ proposal: { id, next, old } }, { codec }) =>
    typeOf(codec.schema, Proposal.name).create({ id, next, old }),
  token: ({ token }, reading) => {
    const kind = unheld(token) ?? (hasInline(token) ? "inline" : undefined);
    return (!kind && richNode(reading)) || sourceNode(kind ?? token.type, reading);
  },
};

const nodeOf = <Kind extends keyof HeldKinds>(held: { kind: Kind } & HeldKinds[Kind], reading: Reading): ProseNode =>
  MAKERS[held.kind](held, reading);

const open = (text: string, codec: Codec): Opened | undefined => {
  const found = segments(text, codec);
  if (!found) return undefined;
  const blocks = found.map(({ from, held, to }) => ({
    from,
    to,
    node: nodeOf(held, { codec, raw: text.slice(from, to) }),
  }));
  return { blocks, start: TicketSource.split(text).head.length, text };
};

const doc = ({ blocks }: Opened): JSONContent => ({
  type: "doc",
  content: blocks.length ? blocks.map(({ node }) => node.toJSON()) : [{ type: "paragraph" }],
});

export const EditorBlocks = { doc, open, segments };

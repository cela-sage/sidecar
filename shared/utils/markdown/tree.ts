import { createMarkdownParser } from "comark";
import { textContent } from "comark/utils";
import alert from "comark/plugins/alert";
import { markdownItAttributes } from "comark/plugins/attributes";
import { markdownItComponents } from "comark/plugins/components";
import frontmatter from "comark/plugins/frontmatter";
import html from "comark/plugins/html";
import taskList from "comark/plugins/task-list";
import type { ComarkPlugin, ElementNode, ElementNodeAttributes, MarkdownDocument, Node } from "comark";
import type { MarkdownExit, RuleInline, StateCore, StateInline, Token } from "markdown-exit";
import type { Role } from "../../types/workstream/state.ts";
import type { InkShape } from "./entry.ts";
import { InkRegistry } from "./registry.ts";
import { keepWildcards } from "./wildcard.ts";

export interface MarkdownTreeOptions {
  surface: "chat" | "documents" | "typed";
}

export interface MarkdownTreeCheck {
  gate?: boolean;
  writer?: Role;
}

type Wrap = (rule: RuleInline) => RuleInline;

type Walk = MarkdownTreeCheck & { parent?: string };

const BLOCK = "$block";
const INLINE = "$inline";
const OPEN = "$open";
const WRITTEN = "as-written";
const TONE = /^tone-(error|warning|success|info|accent)$/;

const closeOf = (src: string, from: number): number => {
  let depth = 0;
  for (let at = from; at < src.length; at++) {
    if (src[at] === "\\") at++;
    else if (src[at] === "[") depth++;
    else if (src[at] === "]" && !--depth) return at;
  }
  return -1;
};

const openOf = (tokens: Token[], close: Token): Token | undefined =>
  tokens.findLast((one) => one.type === close.type && one.nesting === 1 && one.level === close.level);

const ownerOf = (state: StateInline): Token | undefined => {
  const last = state.tokens.at(-1);
  if (state.pending || !last) return undefined;
  if (last.type === "mdc_inline_component" && last.nesting === 0) return last;
  const closes = last.nesting === -1 && (last.type === "mdc_inline_component" || last.type === "mdc_inline_span");
  return closes ? openOf(state.tokens, last) : undefined;
};

const marked =
  (type: string): Wrap =>
  (rule) =>
  (state, silent) => {
    const start = state.pos;
    const from = state.tokens.length;
    if (!rule(state, silent)) return false;
    const token = state.tokens.slice(from).find((one) => one.type === type && one.nesting !== -1);
    if (token) token.meta = { end: state.pos, start };
    return true;
  };

const span: Wrap = (rule) => {
  const mark = marked("mdc_inline_span")(rule);
  return (state, silent) => {
    const close = closeOf(state.src, state.pos);
    return close > 0 && state.src[close + 1] === "{" && mark(state, silent);
  };
};

const props: Wrap = (rule) => (state, silent) => {
  const owner = ownerOf(state);
  if (!owner || !rule(state, silent)) return false;
  if (owner.meta) owner.meta.end = state.pos;
  return true;
};

const WRAPS: Record<string, Wrap> = {
  comark_inline_component: marked("mdc_inline_component"),
  comark_inline_props: props,
  comark_inline_span: span,
};

// comark keeps its rules private, so they are wrapped as they register.
const wrapped = (md: MarkdownExit): void => {
  const { ruler } = md.inline;
  const { after, before } = ruler;
  const wrapping =
    (add: typeof after): typeof after =>
    (...[at, name, rule, options]) =>
      add.call(ruler, at, name, WRAPS[name]?.(rule) ?? rule, options);
  ruler.after = wrapping(after);
  ruler.before = wrapping(before);
  md.use(markdownItComponents).use(markdownItAttributes);
  ruler.after = after;
  ruler.before = before;
};

const sourceOfInline = (inline: Token, state: StateCore): void => {
  const children = inline.children ?? [];
  for (const [at, token] of children.entries()) {
    if (!token.meta || token.nesting === -1 || typeof token.meta.start !== "number") continue;
    const source = inline.content.slice(token.meta.start, token.meta.end);
    if (token.nesting === 0) {
      token.attrSet(INLINE, source);
      continue;
    }
    const close = children.findIndex(
      (one, index) => index > at && one.type === token.type && one.level === token.level,
    );
    const after = children[close + 1];
    if (after?.type === "mdc_inline_props") {
      after.attrSet(INLINE, source);
      continue;
    }
    const held = new state.Token("mdc_inline_props", "span", 0);
    held.hidden = true;
    held.attrs = [[INLINE, source]];
    children.splice(close + 1, 0, held);
  }
};

const sourceOfBlock = (token: Token, lines: string[]): void => {
  const [start = 0, end = start + 1] = token.map ?? [];
  if (token.type === "mdc_block_shorthand") {
    token.attrSet(BLOCK, lines[start] ?? "");
    return;
  }
  const closed = lines[end]?.replace(/^[\s>]*/, "").trimEnd() === token.markup;
  token.attrSet(
    BLOCK,
    lines
      .slice(start, closed ? end + 1 : end)
      .join("\n")
      .trimEnd(),
  );
  if (!closed) token.attrSet(OPEN, "true");
};

const sources = (md: MarkdownExit): void => {
  md.core.ruler.push("ink_sources", (state) => {
    const lines = state.src.split("\n");
    for (const token of state.tokens) {
      if (token.type === "inline") sourceOfInline(token, state);
      const opens = token.type === "mdc_block_open" || token.type === "mdc_block_shorthand";
      if (opens && token.nesting !== -1) sourceOfBlock(token, lines);
    }
  });
};

const syntax = (): ComarkPlugin => ({ markdownItPlugins: [wrapped, sources], name: "ink" });

const wildcards = (): ComarkPlugin => ({ markdownItPlugins: [keepWildcards], name: "wildcards" });

const PLUGINS: Record<MarkdownTreeOptions["surface"], () => ComarkPlugin[]> = {
  // No html plugin: a reply is untrusted, and its XML wrappers must stay literal.
  chat: () => [taskList(), syntax(), wildcards()],
  // A document is a local file the user or Claude wrote, so raw tags render as written.
  documents: () => [frontmatter(), html(), alert(), taskList(), syntax()],
  // What the user typed holds no component, so `::` stays the two colons they wrote.
  typed: () => [taskList(), wildcards()],
};

const parser = ({ surface }: MarkdownTreeOptions): ((markdown: string) => Promise<MarkdownDocument>) => {
  const parse = createMarkdownParser({ autoClose: false, plugins: PLUGINS[surface](), registerDefaultPlugins: false });
  return (markdown) => parse(markdown);
};

const isElement = (node: Node): node is ElementNode => Array.isArray(node) && typeof node[0] === "string";

const fallbackOf = (node: Node): Node[] => {
  if (!isElement(node)) return [node];
  const [, attrs] = node;
  if (typeof attrs[INLINE] === "string") return [attrs[INLINE]];
  return [[WRITTEN, {}, typeof attrs[BLOCK] === "string" ? attrs[BLOCK] : ""]];
};

// A block whose inside is text, such as a terminal's output, hands its lines over as written instead of as Markdown.
const bodyOf = (source: unknown): string =>
  typeof source === "string" ? source.split("\n").slice(1, -1).join("\n") : "";

const valueOf = (value: unknown): unknown => {
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
};

// A bare `{ok}` arrives as `:ok: "true"`, and a flag such as `ok` names the value of the prop that lists it.
const propsOf = (entry: InkShape, attrs: ElementNodeAttributes): unknown => {
  const flags = entry.flags ?? {};
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(attrs)) {
    if (key.startsWith("$")) continue;
    const name = key.replace(/^:/, "");
    const value = key.startsWith(":") ? valueOf(raw) : raw;
    const prop = Object.keys(flags).find((one) => flags[one]?.includes(name));
    if (!prop || value !== true) out[name] = value;
    else if (prop in out) return undefined;
    else out[prop] = name;
  }
  return out;
};

const isWriter = ({ writers }: InkShape, { gate = false, writer }: MarkdownTreeCheck): boolean =>
  !gate || writers === "any" || (!!writer && writers.includes(writer));

const checkedOf = (node: ElementNode, { parent, ...options }: Walk): Node[] => {
  const [tag, attrs, ...children] = node;
  const entry = InkRegistry.of(tag);
  const placed = !!entry && InkRegistry.isWritten(entry) && !attrs[OPEN] && entry.parent === parent;
  const parsed = placed && isWriter(entry, options) ? entry.props.safeParse(propsOf(entry, attrs)) : undefined;
  if (!entry || !parsed?.success) return fallbackOf(node);
  const inside = check(children, { ...options, parent: tag });
  const isLines = entry.content === "text" && entry.form === "block";
  const read: ElementNode = isLines
    ? [tag, { ...parsed.data, text: bodyOf(attrs[BLOCK]) }]
    : [tag, parsed.data, ...inside];
  if (entry.fits && !entry.fits(read)) return fallbackOf(node);
  if (isLines || entry.content !== "text") return [read];
  return [[tag, { ...parsed.data, text: inside.map((one) => textContent(one)).join("") }, ...inside]];
};

const toneOf = (node: ElementNode, options: MarkdownTreeCheck): Node[] => {
  const [, attrs, ...children] = node;
  const keys = Object.keys(attrs).filter((key) => !key.startsWith("$"));
  const [, tone] = (keys.length === 1 && typeof attrs.class === "string" && TONE.exec(attrs.class)) || [];
  return tone ? [["tone", { tone }, ...check(children, options)]] : fallbackOf(node);
};

const check = (nodes: Node[], { parent, ...options }: Walk = {}): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (!isElement(node)) return [node];
    const [tag, attrs, ...children] = node;
    const written = typeof attrs[BLOCK] === "string" || typeof attrs[INLINE] === "string";
    if (written && tag === "span") return toneOf(node, options);
    if (written) return checkedOf(node, { ...options, parent });
    return [[tag, attrs, ...check(children, options)]];
  });

// The work log shows an agent's Markdown, and of a component only the words it holds.
const bare = (nodes: Node[]): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (!isElement(node)) return [node];
    const [tag, attrs, ...children] = node;
    const isBlock = typeof attrs[BLOCK] === "string";
    if (!isBlock && typeof attrs[INLINE] !== "string") return [[tag, attrs, ...bare(children)]];
    if (tag !== "span" && !InkRegistry.of(tag)) return fallbackOf(node);
    const isLine = isBlock && children.some((child) => typeof child === "string");
    return isLine ? [["p", {}, ...bare(children)]] : bare(children);
  });

export const MarkdownTree = { WRITTEN, bare, check, fallbackOf, parser };

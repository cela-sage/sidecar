import {
  InputRule,
  Mark,
  Node,
  markInputRule,
  mergeAttributes,
  type JSONContent,
  type MarkdownLexerConfiguration,
  type MarkdownToken,
  type MarkdownTokenizer,
} from "@tiptap/core";
import { InkRegistry } from "../../../shared/utils/markdown/index.ts";

type Read = (src: string, lexer: MarkdownLexerConfiguration) => MarkdownToken | undefined;

type Chip = "badge" | "command" | "key";

type Atom = "state" | "tag";

interface ChipHtml {
  attrs: Record<string, string>;
  tag: string;
}

const OPEN = /^(:{2,})([a-z][\w-]*)/;
const CARDED = new Set<string>(["Asks", "Cards"]);
const CHIPS: Record<Chip, ChipHtml> = {
  badge: { attrs: { class: "ink-badge" }, tag: "span" },
  command: { attrs: {}, tag: "span" },
  key: { attrs: { class: "ink-kbd" }, tag: "kbd" },
};

const reading =
  (read: Read): MarkdownTokenizer["tokenize"] =>
  (...[src, , lexer]) =>
    read(src, lexer);

const textOf = ({ content = [] }: JSONContent): string => content.map(({ text = "" }) => text).join("");

const isCard = (name: string): boolean => {
  const entry = InkRegistry.of(name);
  return entry?.form === "block" && CARDED.has(entry.slash?.group ?? "");
};

// A card's body may hold blank lines and nested components, so it runs to the line of its own colons.
const closeOf = (lines: string[], colons: string): number => {
  let depth = 0;
  for (const [index, line] of lines.entries()) {
    if (!index) continue;
    if (line.trim() !== colons) depth += OPEN.exec(line)?.[1] === colons ? 1 : 0;
    else if (!depth) return index;
    else depth--;
  }
  return -1;
};

const readCard: Read = (src) => {
  const [, colons = "", kind = ""] = OPEN.exec(src) ?? [];
  if (!isCard(kind)) return undefined;
  const lines = src.split("\n");
  const last = closeOf(lines, colons);
  if (last < 0) return undefined;
  const text = lines.slice(0, last + 1).join("\n");
  return { type: "card", raw: src.startsWith(`${text}\n`) ? `${text}\n` : text, kind, text };
};

// A card holds the comark it was written as, so it writes back the bytes it read and draws from them.
const Card = Node.create({
  name: "card",
  group: "block",
  content: "text*",
  marks: "",
  code: true,
  defining: true,
  addAttributes() {
    return {
      kind: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-kind") ?? "",
        renderHTML: ({ kind }) => ({ "data-kind": String(kind) }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "pre[data-card]", preserveWhitespace: "full" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["pre", mergeAttributes(HTMLAttributes, { "data-card": "" }), ["code", 0]];
  },
  markdownTokenizer: {
    name: "card",
    level: "block",
    start: (src) => src.search(/(?<=\n)::[a-z]/),
    tokenize: reading(readCard),
  },
  parseMarkdown: (token, helpers) =>
    helpers.createNode("card", { kind: token.kind }, token.text ? [helpers.createTextNode(String(token.text))] : []),
  renderMarkdown: (node) => textOf(node),
});

const chip = (name: Chip): Mark => {
  const read = new RegExp(`^:${name}\\[([^\\]\\n]+)\\]`);
  const { attrs, tag } = CHIPS[name];
  return Mark.create({
    name,
    inclusive: false,
    parseHTML() {
      return [{ tag: `${tag}[data-ink="${name}"]` }];
    },
    renderHTML({ HTMLAttributes }) {
      return [tag, mergeAttributes(HTMLAttributes, attrs, { "data-ink": name }), 0];
    },
    addInputRules() {
      return [markInputRule({ find: new RegExp(`:${name}\\[([^\\]\\n]+)\\]$`), type: this.type })];
    },
    markdownTokenizer: {
      name,
      level: "inline",
      start: (src) => src.indexOf(`:${name}[`),
      tokenize: reading((src, lexer) => {
        const [raw, text] = read.exec(src) ?? [];
        return raw && text ? { type: name, raw, text, tokens: lexer.inlineTokens(text) } : undefined;
      }),
    },
    parseMarkdown: (token, helpers) => helpers.applyMark(name, helpers.parseInline(token.tokens ?? [])),
    renderMarkdown: (node, helpers) => `:${name}[${helpers.renderChildren(node)}]`,
  });
};

const atom = (name: Atom): Node => {
  const read = new RegExp(`^:${name}\\{([^}\\n]*)\\}`);
  const sourceOf = (props: unknown): string => `:${name}{${String(props ?? "")}}`;
  return Node.create({
    name,
    group: "inline",
    inline: true,
    atom: true,
    addAttributes() {
      return {
        props: {
          default: "",
          parseHTML: (element) => element.getAttribute("data-props") ?? "",
          renderHTML: ({ props }) => ({ "data-props": String(props) }),
        },
      };
    },
    parseHTML() {
      return [{ tag: `span[data-ink="${name}"]` }];
    },
    renderHTML({ HTMLAttributes, node }) {
      return ["span", mergeAttributes(HTMLAttributes, { "data-ink": name }), sourceOf(node.attrs.props)];
    },
    renderText: ({ node }) => sourceOf(node.attrs.props),
    addInputRules() {
      return [
        new InputRule({
          find: new RegExp(`:${name}\\{([^}\\n]*)\\}$`),
          handler: ({ match, range, state }) => {
            state.tr.replaceWith(range.from, range.to, this.type.create({ props: match[1] ?? "" }));
          },
        }),
      ];
    },
    markdownTokenizer: {
      name,
      level: "inline",
      start: (src) => src.indexOf(`:${name}{`),
      tokenize: reading((src) => {
        const [raw, props] = read.exec(src) ?? [];
        return raw ? { type: name, raw, props } : undefined;
      }),
    },
    parseMarkdown: (token, helpers) => helpers.createNode(name, { props: token.props }),
    renderMarkdown: (node) => sourceOf(node.attrs?.props),
  });
};

export const EditorComponents = {
  Card,
  State: atom("state"),
  Tag: atom("tag"),
  marks: [chip("badge"), chip("command"), chip("key")],
};

import { Node, type MarkdownToken } from "@tiptap/core";

const CALLOUT = /^::callout(?:\{tone="(error|warning|success|info|accent)"\})?[ \t]*\n([\s\S]*?)\n::[ \t]*(?:\n|$)/;

// A callout is comark's ::callout with its optional tone, and any other prop leaves it a source block.
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      tone: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-tone") ?? "",
        renderHTML: ({ tone }) => (tone ? { "data-tone": String(tone) } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-callout]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", { ...HTMLAttributes, "data-callout": "" }, 0];
  },
  markdownTokenizer: {
    name: "callout",
    level: "block",
    start: (src) => src.search(/(?<=\n)::callout\b/),
    tokenize: (...[src, , lexer]): MarkdownToken | undefined => {
      const [raw, tone = "", body = ""] = CALLOUT.exec(src) ?? [];
      return raw ? { type: "callout", raw, tone, tokens: lexer.blockTokens(body) } : undefined;
    },
  },
  parseMarkdown: (token, helpers) => {
    const blocks = helpers.parseChildren(token.tokens ?? []);
    return helpers.createNode(
      "callout",
      { tone: token.tone },
      blocks.length ? blocks : [helpers.createNode("paragraph")],
    );
  },
  renderMarkdown: (node, helpers) => {
    const tone = String(node.attrs?.tone ?? "");
    return `::callout${tone ? `{tone="${tone}"}` : ""}\n${helpers.renderChildren(node.content ?? [], "\n\n")}\n::`;
  },
});

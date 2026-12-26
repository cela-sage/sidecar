import { Mark, mergeAttributes, type MarkdownToken } from "@tiptap/core";

const HTML = new Set(
  (
    "a abbr address area article aside audio b base bdi bdo blockquote body br button canvas caption cite code col colgroup " +
    "data datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head " +
    "header hgroup hr html i iframe img input ins kbd label legend li link main map mark menu meta meter nav noscript object " +
    "ol optgroup option output p picture pre progress q rp rt ruby s samp script search section select slot small source " +
    "span strong style sub summary sup table tbody td template textarea tfoot th thead time title tr track u ul var video wbr"
  ).split(" "),
);

const TAG = /^<\/?([A-Za-z][\w-]*)(?:\s[^<>\n]*)?>/;

// Marked reads a placeholder such as <their name> as inline HTML, so this mark takes it first and writes it back as typed.
export const Literal = Mark.create({
  name: "literal",
  code: true,
  inclusive: false,
  parseHTML() {
    return [{ tag: "span[data-literal]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-literal": "" }), 0];
  },
  markdownTokenizer: {
    name: "literal",
    level: "inline",
    start: (src) => src.search(/<\/?[A-Za-z]/),
    tokenize: (...[src]): MarkdownToken | undefined => {
      const [raw, tag = ""] = TAG.exec(src) ?? [];
      return raw && !HTML.has(tag.toLowerCase()) ? { type: "literal", raw, text: raw } : undefined;
    },
  },
  parseMarkdown: (token, helpers) => helpers.applyMark("literal", [{ type: "text", text: token.raw }]),
  renderMarkdown: (node, helpers) => helpers.renderChildren(node),
});

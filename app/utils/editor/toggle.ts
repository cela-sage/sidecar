import { Node, type MarkdownToken } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    toggle: {
      setToggle: () => ReturnType;
    };
  }
}

export type ToggleForm = "comark" | "html";

const COMARK = /^::toggle\{title=(?:"([^"\n]*)"|'([^'\n]*)')\}[ \t]*\n([\s\S]*?)\n::[ \t]*(?:\n|$)/;
const DETAILS = /^<details>[ \t]*\n[ \t]*<summary>([^\n]*?)<\/summary>[ \t]*\n([\s\S]*?)\n<\/details>[ \t]*(?:\n|$)/;

interface Read {
  body: string;
  form: ToggleForm;
  raw: string;
  title: string;
}

const readOf = (src: string): Read | undefined => {
  const [raw, double, single, body] = COMARK.exec(src) ?? [];
  if (raw) return { body: body ?? "", form: "comark", raw, title: double ?? single ?? "" };
  const [html, summary, inside] = DETAILS.exec(src) ?? [];
  return html ? { body: inside ?? "", form: "html", raw: html, title: summary ?? "" } : undefined;
};

// A title holding a double quote is written in single quotes, so comark reads it back whole.
const comarkOf = (title: string, body: string): string =>
  `::toggle{title=${title.includes('"') ? `'${title}'` : `"${title}"`}}\n${body}\n::`;

// A toggle written as a details fold, or as comark's ::toggle, is written back in the form it came in.
export const Toggle = Node.create({
  name: "toggle",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      form: { default: "comark", rendered: false },
      title: {
        default: "",
        parseHTML: (element) => element.querySelector("summary")?.textContent ?? "",
        rendered: false,
      },
    };
  },
  // Turning a line into a toggle makes its text the title, over an empty body that takes the caret.
  addCommands() {
    return {
      setToggle:
        () =>
        ({ dispatch, state, tr }) => {
          const { $from } = tr.selection;
          const paragraph = state.schema.nodes.paragraph;
          if (!$from.parent.isTextblock || !$from.depth || !paragraph) return false;
          const at = $from.before();
          const toggle = this.type.create({ form: "comark", title: $from.parent.textContent }, paragraph.create());
          if (dispatch) tr.replaceWith(at, $from.after(), toggle).setSelection(TextSelection.create(tr.doc, at + 2));
          return true;
        },
    };
  },
  parseHTML() {
    return [{ tag: "details", contentElement: "[data-toggle-body]" }];
  },
  renderHTML({ node }) {
    return ["details", {}, ["summary", {}, String(node.attrs.title)], ["div", { "data-toggle-body": "" }, 0]];
  },
  markdownTokenizer: {
    name: "toggle",
    level: "block",
    start: (src) => src.search(/(?<=\n)(?:::toggle\{|<details>)/),
    tokenize: (...[src, , lexer]): MarkdownToken | undefined => {
      const read = readOf(src);
      return (
        read && {
          type: "toggle",
          form: read.form,
          raw: read.raw,
          title: read.title,
          tokens: lexer.blockTokens(read.body),
        }
      );
    },
  },
  parseMarkdown: (token, helpers) => {
    const blocks = helpers.parseChildren(token.tokens ?? []);
    return helpers.createNode(
      "toggle",
      { form: token.form, title: token.title },
      blocks.length ? blocks : [helpers.createNode("paragraph")],
    );
  },
  renderMarkdown: (node, helpers) => {
    const body = helpers.renderChildren(node.content ?? [], "\n\n");
    const title = String(node.attrs?.title ?? "");
    return node.attrs?.form === "html"
      ? `<details>\n<summary>${title}</summary>\n\n${body}\n\n</details>`
      : comarkOf(title, body);
  },
});

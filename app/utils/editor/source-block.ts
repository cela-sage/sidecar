import { Node, mergeAttributes, type JSONContent } from "@tiptap/core";

const textOf = ({ content = [] }: JSONContent): string => content.map(({ text = "" }) => text).join("");

export const SourceBlock = Node.create({
  name: "sourceBlock",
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
    return [{ tag: "pre[data-source]", preserveWhitespace: "full" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["pre", mergeAttributes(HTMLAttributes, { "data-source": "" }), ["code", 0]];
  },
  renderMarkdown: (node) => textOf(node),
});

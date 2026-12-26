import { Node, mergeAttributes, type JSONContent, type NodeConfig } from "@tiptap/core";

const textOf = ({ content = [] }: JSONContent): string => content.map(({ text = "" }) => text).join("");

export const heldAsWritten = (mark: string): Partial<NodeConfig> => ({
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
    return [{ tag: `pre[data-${mark}]`, preserveWhitespace: "full" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["pre", mergeAttributes(HTMLAttributes, { [`data-${mark}`]: "" }), ["code", 0]];
  },
  renderMarkdown: (node) => textOf(node),
});

export const SourceBlock = Node.create({ name: "sourceBlock", ...heldAsWritten("source") });

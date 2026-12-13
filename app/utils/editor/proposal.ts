import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { Proposals } from "../../../shared/utils/edit/index.ts";

export interface ProposalSettle {
  action: "accept" | "revert";
  id: string;
}

export interface ProposalOptions {
  settle?: (settle: ProposalSettle) => Promise<void>;
}

const firstId = (doc: ProseNode): string => {
  let id = "";
  doc.descendants((node) => {
    if (!id && node.type.name === "proposal") id = String(node.attrs.id);
    return !id;
  });
  return id;
};

export const Proposal = Node.create<ProposalOptions>({
  name: "proposal",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,
  addOptions() {
    return {};
  },
  addAttributes() {
    return {
      id: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-proposal") ?? "",
        renderHTML: ({ id }) => ({ "data-proposal": String(id) }),
      },
      next: { default: "", rendered: false },
      old: { default: "", rendered: false },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-proposal]" }];
  },
  renderHTML({ HTMLAttributes, node }) {
    return ["div", mergeAttributes(HTMLAttributes), ["del", String(node.attrs.old)], ["ins", String(node.attrs.next)]];
  },
  renderMarkdown: ({ attrs = {} }) =>
    Proposals.format({ id: String(attrs.id ?? ""), next: String(attrs.next ?? ""), old: String(attrs.old ?? "") }),
  addKeyboardShortcuts() {
    return {
      Escape: () => {
        const id = firstId(this.editor.state.doc);
        if (!id || !this.options.settle) return false;
        void this.options.settle({ action: "revert", id });
        return true;
      },
    };
  },
});

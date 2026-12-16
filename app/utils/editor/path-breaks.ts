import { Extension } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const key = new PluginKey<DecorationSet>("pathBreaks");
const INNER_SLASH = /(?<=.)\/(?=.)/g;

const breakAt = (): HTMLElement => document.createElement("wbr");

const breaksOf = (doc: ProseNode): DecorationSet => {
  const found: Decoration[] = [];
  doc.descendants((node, at) => {
    const code = node.marks.find((mark) => mark.type.name === "code");
    if (!node.text || !code) return;
    for (const { index } of node.text.matchAll(INNER_SLASH))
      found.push(Decoration.widget(at + index + 1, breakAt, { key: "wbr", marks: [code], side: -1 }));
  });
  return DecorationSet.create(doc, found);
};

// Chrome never breaks a line at a slash, so a long path in backticks broke between two letters instead.
export const PathBreaks = Extension.create({
  name: "pathBreaks",
  addProseMirrorPlugins: () => [
    new Plugin({
      key,
      state: {
        init: (_, { doc }) => breaksOf(doc),
        apply: (tr, held) => (tr.docChanged ? breaksOf(tr.doc) : held),
      },
      props: { decorations: (state) => key.getState(state) },
    }),
  ],
});

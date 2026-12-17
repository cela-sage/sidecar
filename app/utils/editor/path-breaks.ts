import { Extension } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const key = new PluginKey<DecorationSet>("pathBreaks");
const PART = /\/?[^/]+\/?|\//g;
// About one line of the narrowest page, so a longer part may still break instead of running past the page.
const WHOLE_PART = 40;

const breakAt = (): HTMLElement => document.createElement("wbr");

const breaksOf = (doc: ProseNode): DecorationSet => {
  const found: Decoration[] = [];
  doc.descendants((node, at) => {
    const code = node.marks.find((mark) => mark.type.name === "code");
    if (!node.text?.includes("/") || !code) return;
    for (const { 0: part, index } of node.text.matchAll(PART)) {
      const from = at + index;
      const to = from + part.length;
      if (part.length <= WHOLE_PART) found.push(Decoration.inline(from, to, { class: "path-part" }));
      if (part.endsWith("/") && to < at + node.text.length)
        found.push(Decoration.widget(to, breakAt, { key: "wbr", marks: [code], side: -1 }));
    }
  });
  return DecorationSet.create(doc, found);
};

// Chrome never breaks a line at a slash and does break one at a hyphen, so a path in backticks broke inside a name.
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

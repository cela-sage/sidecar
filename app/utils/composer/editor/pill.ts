import { Node } from "@tiptap/core";
import type { Node as ProseNode, Schema } from "@tiptap/pm/model";
import { type EditorState, Plugin, type Transaction } from "@tiptap/pm/state";
import type { Transform } from "@tiptap/pm/transform";
import type { Span } from "../../../../shared/utils/spans.ts";
import { PromptFlat } from "./flat.ts";

/** `draw` puts the pill in the element and answers how to take it down. */
export interface PillOptions {
  draw: (on: HTMLElement, text: string) => () => void;
  spansIn: (said: string) => Span[];
}

export interface PillFilling {
  caret?: number;
  schema: Schema;
  spans: Span[];
}

const NAME = "pill";

// A name still being typed stays words, or "@Theo" would close before "@Theodora" is there.
const isTyping = ({ end, start }: Span, caret?: number): boolean => !!caret && caret > start && caret <= end;

const fill = <Tr extends Transform>(tr: Tr, { caret, schema, spans }: PillFilling): Tr => {
  const flat = PromptFlat.of(tr.doc);
  const type = schema.nodes[NAME];
  for (const span of spans.toReversed()) {
    if (!type || isTyping(span, caret)) continue;
    const [from, to] = [flat.posOf(span.start), flat.posOf(span.end)];
    const attrs = { text: flat.text.slice(span.start, span.end) };
    tr.replaceWith(from, to, type.create(attrs, undefined, tr.doc.resolve(from + 1).marks()));
  }
  return tr;
};

const fillTyped = ({ doc, schema, selection, tr }: EditorState, spansIn: PillOptions["spansIn"]): Transaction => {
  const flat = PromptFlat.of(doc);
  const caret = selection.empty ? flat.offsetOf(selection.head) : undefined;
  return fill(tr, { caret, schema, spans: spansIn(flat.said) });
};

const node = Node.create<PillOptions>({
  name: NAME,
  atom: true,
  group: "inline",
  inline: true,
  selectable: false,
  addAttributes: () => ({ text: { default: "", rendered: false } }),
  addNodeView() {
    return ({ node: { attrs } }) => {
      const dom = document.createElement("span");
      return { destroy: this.options.draw(dom, String(attrs.text)), dom, ignoreMutation: () => true };
    };
  },
  addOptions: () => ({ draw: () => () => undefined, spansIn: () => [] }),
  addProseMirrorPlugins() {
    const { spansIn } = this.options;
    return [
      new Plugin({
        appendTransaction: (transactions, ...[, state]) => {
          if (!transactions.some(({ docChanged }) => docChanged)) return undefined;
          const tr = fillTyped(state, spansIn);
          return tr.docChanged ? tr : undefined;
        },
      }),
    ];
  },
  extendNodeSchema: ({ name }) => (name === NAME ? { leafText: ({ attrs }: ProseNode) => String(attrs.text) } : {}),
  renderHTML: ({ node: { attrs } }) => ["span", String(attrs.text)],
});

export const PromptPill = { fill, fillTyped, node };

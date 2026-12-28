import { Extension, type AnyExtension } from "@tiptap/core";
import CodeBlock from "@tiptap/extension-code-block";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { Plugin, Selection, TextSelection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import { saidBy } from "./flat.ts";
import { PromptMarks } from "./marks.ts";
import { type PillOptions, PromptPill } from "./pill.ts";

const BREAKS = /\n/g;

const breaksIn = (doc: ProseNode): number[] => {
  const breaks: number[] = [];
  doc.descendants((node, pos, parent) => {
    if (node.type.name === "hardBreak") breaks.push(pos);
    if (node.isText && !parent?.type.spec.code)
      breaks.push(...[...(node.text ?? "").matchAll(BREAKS)].map(({ index }) => pos + index));
  });
  return breaks;
};

// A list, a quote and a shortcut read a line at a time, so what comes in as one paragraph of several lines is split.
const Lines = Extension.create({
  name: "lines",
  addProseMirrorPlugins: () => [
    new Plugin({
      appendTransaction: (transactions, ...[, { doc, tr }]) => {
        if (!transactions.some(({ docChanged }) => docChanged)) return undefined;
        for (const pos of breaksIn(doc).toReversed()) tr.delete(pos, pos + 1).split(pos);
        return tr.docChanged ? tr : undefined;
      },
    }),
  ],
});

// Each line of the prompt is a paragraph of its own, so lines turned into code together have to become one block.
const Fence = CodeBlock.extend({
  addCommands() {
    return {
      ...this.parent?.(),
      setCodeBlock:
        (attributes) =>
        ({ commands, tr }) => {
          const { $from, $to } = tr.selection;
          const range = $from.blockRange($to);
          if (!range) return commands.setNode(this.name, attributes);
          const text = tr.doc.textBetween(range.start, range.end, "\n", saidBy);
          tr.replaceWith(
            range.start,
            range.end,
            this.type.create(attributes, text ? tr.doc.type.schema.text(text) : []),
          );
          tr.setSelection(TextSelection.create(tr.doc, range.start + 1, range.start + 1 + text.length));
          return true;
        },
    };
  },
  addKeyboardShortcuts() {
    const { Enter: leave, ...keys } = this.parent?.() ?? {};
    return { ...keys, ...(leave ? { "Shift-Enter": leave } : {}) };
  },
}).configure({ enableTabIndentation: true });

// The editor's own ⌘A selects the page and not its words, which the bar over them can't format.
const Keys = Extension.create({
  name: "promptKeys",
  addKeyboardShortcuts: () => ({
    "Mod-a": ({ editor: { commands, state } }) =>
      commands.setTextSelection({ from: Selection.atStart(state.doc).from, to: Selection.atEnd(state.doc).to }),
    "Shift-Enter": ({ editor }) =>
      editor.commands.first(({ commands }) => [
        () => commands.newlineInCode(),
        () => commands.splitListItem("listItem"),
        () => commands.liftEmptyBlock(),
        () => commands.splitBlock(),
      ]),
  }),
});

const extensions = (pills: PillOptions): AnyExtension[] => [
  StarterKit.configure({
    codeBlock: false,
    dropcursor: false,
    gapcursor: false,
    heading: false,
    horizontalRule: false,
    link: { autolink: false, markdownLinks: true, openOnClick: false },
    trailingNode: false,
    underline: false,
  }),
  PromptMarks,
  PromptPill.node.configure(pills),
  Lines,
  Keys,
  Fence,
];

const TYPED = [PromptMarks.name, Fence.name, "blockquote", "bulletList", "link", "orderedList"];

export const PromptNodes = { TYPED, extensions };

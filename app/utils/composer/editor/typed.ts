import type { Node as ProseNode } from "@tiptap/pm/model";
import { type EditorState, TextSelection, type Transaction } from "@tiptap/pm/state";
import type { Typed } from "../../mentions.ts";
import { PromptFlat } from "./flat.ts";

export interface PromptFence {
  language: string;
}

const FENCE = /^```(\S*)$/;

const isBare = ({ childCount, firstChild }: ProseNode): boolean =>
  childCount === 1 && firstChild?.type.name === "paragraph" && !firstChild.content.size;

const of = ({ doc, selection }: EditorState): Typed => {
  const flat = PromptFlat.of(doc);
  return { caret: flat.offsetOf(selection.head), text: flat.text };
};

const fenceAt = ({ selection: { $from, empty } }: EditorState): PromptFence | undefined => {
  const isAtEnd = empty && $from.parentOffset === $from.parent.content.size;
  const [opens, language = ""] = (isAtEnd && FENCE.exec($from.parent.textContent)) || [];
  return opens ? { language } : undefined;
};

const sharedStart = (a: string, b: string): number => {
  let at = 0;
  while (at < a.length && a[at] === b[at]) at++;
  return at;
};

const sharedEnd = (a: string, b: string): number => {
  let at = 0;
  while (at < Math.min(a.length, b.length) && a.at(-1 - at) === b.at(-1 - at)) at++;
  return at;
};

/** Changes only the characters that differ, so what stands around them keeps its formatting. */
const change = (state: EditorState, by: (from: Typed) => Typed): Transaction => {
  const from = of(state);
  const next = by(from);
  const { tr } = state;
  if (from.text !== next.text) {
    const flat = PromptFlat.of(state.doc);
    const start = sharedStart(from.text, next.text);
    const end = sharedEnd(from.text.slice(start), next.text.slice(start));
    const said = next.text.slice(start, next.text.length - end);
    tr.insertText(said, flat.posOf(start), flat.posOf(from.text.length - end));
  }
  const caret = PromptFlat.of(tr.doc).posOf(next.caret);
  return tr.setSelection(TextSelection.create(tr.doc, caret)).scrollIntoView();
};

export const PromptTyped = { change, fenceAt, isBare, of };

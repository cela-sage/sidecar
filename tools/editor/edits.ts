import type { JSONContent } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { SourceBlock, type EditorSource } from "../../app/utils/editor/source/index.ts";

const WORD = /\b[A-Za-z]{4,}\b/;

type Reword = (json: JSONContent) => JSONContent | undefined;

type Where = "body" | "end" | "kind" | "placeholder" | "title";

interface Edit {
  index: number;
  reword: Reword;
  where: Where;
}

// A word in a component's ::name would rename the block, so on a line opening on a colon only a word after the name counts.
const wordIn = (text: string): { at: number; word: string } | undefined => {
  let at = 0;
  for (const line of text.split("\n")) {
    const name = /^:+[a-z][\w-]*|^:.*/.exec(line)?.[0] ?? "";
    const found = WORD.exec(line.slice(name.length));
    if (found) return { at: at + name.length + found.index, word: found[0] };
    at += line.length + 1;
  }
  return undefined;
};

const swapped = (text: string, { at, word }: { at: number; word: string }): string =>
  text.slice(0, at) + (word === "changed" ? "edited" : "changed") + text.slice(at + word.length);

const reworded: Reword = (json) => {
  const found = json.text ? wordIn(json.text) : undefined;
  if (found) return { ...json, text: swapped(json.text ?? "", found) };
  const content = json.content ?? [];
  for (const [index, child] of content.entries()) {
    const next = reworded(child);
    if (next) return { ...json, content: content.with(index, next) };
  }
  return undefined;
};

const retitled: Reword = (json) =>
  json.type === "toggle"
    ? { ...json, attrs: { ...json.attrs, title: `${String(json.attrs?.title ?? "")} changed` } }
    : undefined;

// A word typed after a heading's last one, since autolink reads the word before a typed space as a link.
const ended: Reword = (json) => {
  const last = json.content?.at(-1);
  return json.type === "heading" && last?.type === "text" && !last.marks?.length && /\S$/.test(last.text ?? "")
    ? { ...json, content: json.content?.with(-1, { ...last, text: `${last.text ?? ""} changed` }) }
    : undefined;
};

const isLiteral = (json: JSONContent | undefined): boolean => !!json?.marks?.some(({ type }) => type === "literal");

// The word edited sits in the text right before or after a placeholder, which is where an escape would leak in.
const beside: Reword = (json) => {
  const content = json.content ?? [];
  for (const [index, child] of content.entries()) {
    for (const near of isLiteral(child) ? [index - 1, index + 1] : []) {
      const one = content[near];
      const found = one?.text && !isLiteral(one) ? wordIn(one.text) : undefined;
      if (one && found)
        return { ...json, content: content.with(near, { ...one, text: swapped(one.text ?? "", found) }) };
    }
    const next = beside(child);
    if (next) return { ...json, content: content.with(index, next) };
  }
  return undefined;
};

const kindOf = ({ attrs, type }: ProseNode): string =>
  type.name === SourceBlock.name ? `source:${String(attrs.kind)}` : [type.name, attrs.kind].filter(Boolean).join(":");

const samples = (opened: EditorSource.Opened): number[] => {
  const seen = new Map<string, number>();
  for (const [index, { node }] of opened.blocks.entries()) {
    if (!seen.has(kindOf(node)) && wordIn(node.textContent)) seen.set(kindOf(node), index);
  }
  return [...seen.values()];
};

// One edit per kind, one in each toggle's body and title and beside each placeholder, and one typed after a heading.
const editsOf = (opened: EditorSource.Opened): Edit[] => {
  const edits: Edit[] = samples(opened).map((index) => ({ index, reword: reworded, where: "kind" }));
  const heading = opened.blocks.findIndex(({ node }) => ended(node.toJSON()));
  if (heading >= 0) edits.push({ index: heading, reword: ended, where: "end" });
  for (const [index, { node }] of opened.blocks.entries()) {
    const json = node.toJSON();
    if (node.type.name === "toggle")
      edits.push({ index, reword: reworded, where: "body" }, { index, reword: retitled, where: "title" });
    if (beside(json)) edits.push({ index, reword: beside, where: "placeholder" });
  }
  return edits;
};

export const Edits = { editsOf, kindOf, reworded, samples, wordIn };

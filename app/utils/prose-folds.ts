import type { Node } from "comark";
import { Paragraphs } from "./paragraphs.ts";
import { ProseTree } from "./prose-tree.ts";

type Element = Exclude<Node, string>;

export type FoldKind = "code" | "list" | "paragraph" | "section" | "tools" | "turn";

export interface FoldFace {
  lead?: string;
  words: string;
  meta: string;
  isMono?: boolean;
}

interface Unit {
  node: Element;
  kind: FoldKind;
  end: number;
}

export interface FoldsOf {
  raw: Node[];
  groups: Node[][];
  prefix: string;
}

const KINDS: Partial<Record<string, FoldKind>> = {
  p: "paragraph",
  ul: "list",
  ol: "list",
  pre: "code",
  h1: "section",
  h2: "section",
  h3: "section",
  h4: "section",
  h5: "section",
  h6: "section",
};

const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;

const tagOf = (node?: Node): string => (node && typeof node !== "string" ? (node[0] ?? "") : "");

const rawOf = (node: Node): string => (typeof node === "string" ? node : (node.slice(2) as Node[]).map(rawOf).join(""));

const textOf = (node: Node): string => rawOf(node).replace(/\s+/g, " ").trim();

const firstWords = (node?: Node): string => {
  if (!node || typeof node === "string") return "";
  if (tagOf(node) === "p") return textOf(node);
  if (tagOf(node) !== "ul" && tagOf(node) !== "ol") return "";
  const [item] = (node.slice(2) as Node[]).filter((one) => typeof one !== "string");
  return item ? textOf(item) : "";
};

const levelOf = (node?: Node): number => (/^h[1-6]$/.test(tagOf(node)) ? Number(tagOf(node)[1]) : 7);

// A section runs to the next heading of its own level or higher, so a subheading folds with the section it sits in.
const sectionEnd = (raw: Node[], at: number, to: number): number => {
  const own = levelOf(raw[at]);
  for (let next = at + 1; next < to; next += 1) if (levelOf(raw[next]) <= own) return next;
  return to;
};

const unitAt = (raw: Node[], at: number, to: number): Unit | undefined => {
  const node = raw[at];
  if (!node || typeof node === "string") return undefined;
  const kind = KINDS[tagOf(node)];
  if (!kind) return undefined;
  if (kind !== "section") return { node, kind, end: at + 1 };
  const end = sectionEnd(raw, at, to);
  return end > at + 1 ? { node, kind, end } : undefined;
};

const faceOf = (raw: Node[], at: number, { node, kind, end }: Unit): FoldFace => {
  if (kind === "section") {
    return { lead: textOf(node), words: firstWords(raw[at + 1]), meta: `section · ${count(end - at - 1, "block")}` };
  }
  if (kind === "list") {
    const items = (node.slice(2) as Node[]).filter((one) => typeof one !== "string");
    return { words: firstWords(node), meta: `list · ${count(items.length, "item")}` };
  }
  if (kind === "code") {
    const caption = ProseTree.captionOf({ filename: String(node[1].filename ?? ""), meta: String(node[1].meta ?? "") });
    const lines = rawOf(node).split("\n").filter(Boolean).length;
    const lead = caption ? `${caption.path}${caption.range}` : String(node[1].language ?? "");
    return { lead, isMono: true, words: "", meta: `code · ${count(lines, "line")}` };
  }
  const text = textOf(node);
  return { words: text, meta: `paragraph · ${count(Paragraphs.wordsIn(text), "word")}` };
};

// A block is named by its place in the parsed reply, which no later transform of the nodes moves.
const withFolds = ({ raw, groups, prefix }: FoldsOf): Node[] => {
  const fold = (from: number, to: number): Node[] => {
    const out: Node[] = [];
    for (let at = from; at < to; ) {
      const unit = unitAt(raw, at, to);
      if (!unit) {
        out.push(...(groups[at] ?? []));
        at += 1;
        continue;
      }
      const inside = unit.kind === "section" ? fold(at + 1, unit.end) : [];
      out.push(["fold", { id: `${prefix}/${at}`, of: unit.kind, ...faceOf(raw, at, unit) }, ...(groups[at] ?? []), ...inside]);
      at = unit.end;
    }
    return out;
  };
  return fold(0, raw.length);
};

export const ProseFolds = { count, textOf, withFolds };

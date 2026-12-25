import type { ElementNode, Node } from "comark";
import { ProseWords } from "../markdown/ref/words.ts";

const BANG = /^\s*!\s+(\S.*?)\s*$/;
const VERBATIM = new Set(["a", "pre", "code", "line-ref", "media-ref", "media-set", "tag", "command-ref"]);

const of = (text: string): string | undefined => {
  const [first = ""] = text.trimStart().split("\n");
  if (!BANG.test(first)) return undefined;
  return text
    .split("\n")
    .flatMap((line) => BANG.exec(line)?.[1] ?? [])
    .join("\n");
};

const inCode = (node: ElementNode): Node | undefined => {
  const command = node[0] === "code" && of(ProseWords.onlyText(node) ?? "");
  return command ? ["command-ref", { command }, node] : undefined;
};

const withRefs = (nodes: Node[]): Node[] => ProseWords.mark(nodes, { verbatim: VERBATIM, whole: inCode });

export const SuggestedCommand = { withRefs };

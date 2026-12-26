import type { ElementNode, Node } from "comark";

export interface WordsMark {
  verbatim: ReadonlySet<string>;
  split?: (text: string, next?: Node) => Node[];
  whole?: (node: ElementNode) => Node | undefined;
}

const mark = (nodes: Node[], how: WordsMark): Node[] =>
  nodes.flatMap((node, at): Node[] => {
    if (typeof node === "string") return how.split?.(node, nodes[at + 1]) ?? [node];
    const [tag, attrs, ...children] = node;
    if (!tag) return [node];
    const whole = how.whole?.([tag, attrs, ...children]);
    if (whole) return [whole];
    return how.verbatim.has(tag) ? [node] : [[tag, attrs, ...mark(children, how)]];
  });

const onlyText = ([, , only, ...rest]: ElementNode): string | undefined =>
  !rest.length && typeof only === "string" ? only : undefined;

export const ProseWords = { mark, onlyText };

import type { ElementNode, Node } from "comark";

export interface WordsMark {
  /** Tags whose words stay as they were written. */
  verbatim: ReadonlySet<string>;
  split?: (text: string, next?: Node) => Node[];
  /** What a tag becomes as one, for one that is read whole. */
  whole?: (node: ElementNode) => Node | undefined;
}

/** Marks up the words of a parsed text wherever they stand, however deep. */
const mark = (nodes: Node[], how: WordsMark): Node[] =>
  nodes.flatMap((node, at): Node[] => {
    if (typeof node === "string") return how.split?.(node, nodes[at + 1]) ?? [node];
    const [tag, attrs, ...children] = node;
    if (!tag) return [node];
    const whole = how.whole?.([tag, attrs, ...children]);
    if (whole) return [whole];
    return how.verbatim.has(tag) ? [node] : [[tag, attrs, ...mark(children, how)]];
  });

/** The text of a tag that holds nothing else, such as inline code. */
const onlyText = ([, , only, ...rest]: ElementNode): string | undefined =>
  !rest.length && typeof only === "string" ? only : undefined;

export const ProseWords = { mark, onlyText };

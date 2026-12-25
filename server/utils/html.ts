import { type DefaultTreeAdapterTypes, defaultTreeAdapter, html as Spec, parse } from "parse5";
import { oneLine } from "../../shared/utils/text.ts";

export type HtmlDocument = DefaultTreeAdapterTypes.Document;
export type HtmlElement = DefaultTreeAdapterTypes.Element;
type HtmlNode = DefaultTreeAdapterTypes.ChildNode;
type HtmlParent = HtmlDocument | HtmlElement;

export interface HtmlSpan {
  from: number;
  to: number;
}

const { isElementNode, isTextNode } = defaultTreeAdapter;

// What a page carries beside its prose. A <noscript> holds its markup as plain text, as in a browser that runs scripts.
const NOT_PROSE = new Set(["noscript", "script", "style", "svg"]);

/**
 * Every element keeps where its tags stand in the source, so an edit can leave the rest of the file as written.
 * A byte order mark reads as a space, because left as text it would open the body before the doctype.
 */
const read = (source: string): HtmlDocument => parse(source.replace(/^\uFEFF/, " "), { sourceCodeLocationInfo: true });

// A loop and not a recursion, since nothing limits how deep a page from the web nests.
const nodesIn = (root: HtmlParent, skipped?: Set<string>): HtmlNode[] => {
  const found: HtmlNode[] = [];
  const waiting = root.childNodes.toReversed();
  for (let node = waiting.pop(); node; node = waiting.pop()) {
    if (skipped?.has(node.nodeName)) continue;
    found.push(node);
    if (!isElementNode(node)) continue;
    for (const child of node.childNodes.toReversed()) waiting.push(child);
  }
  return found;
};

const childrenOf = (parent: HtmlParent): HtmlElement[] => parent.childNodes.filter(isElementNode);

const elementsIn = (root: HtmlParent, tag?: string): HtmlElement[] =>
  nodesIn(root)
    .filter(isElementNode)
    .filter((el) => !tag || el.tagName === tag);

const attributeOf = (el: HtmlElement, name: string): string | undefined =>
  el.attrs.find((one) => one.name === name)?.value;

const bodyOf = (page: HtmlDocument): HtmlElement | undefined => elementsIn(page, "body")[0];

/** The same text as the browser's `textContent`. */
const textOf = (el: HtmlElement): string =>
  nodesIn(el)
    .filter(isTextNode)
    .map(({ value }) => value)
    .join("");

/** The words a reader sees, on one line. */
const proseOf = (el: HtmlElement): string =>
  oneLine(
    nodesIn(el, NOT_PROSE)
      .filter(isTextNode)
      .map(({ value }) => value)
      .join(" "),
  );

/** Empty when the source was cut inside the title, since half a title reads as a wrong one. */
const titleOf = (page: HtmlDocument): string => {
  const title = elementsIn(page, "title").find((el) => el.namespaceURI === Spec.NS.HTML);
  return title?.sourceCodeLocation?.endTag ? oneLine(textOf(title)) : "";
};

/** Where an element's content stands in the source. An element the browser adds by itself, such as a `<tbody>`, stands nowhere. */
const innerOf = ({ sourceCodeLocation: at }: HtmlElement): HtmlSpan | undefined =>
  at?.startTag && { from: at.startTag.endOffset, to: at.endTag?.startOffset ?? at.endOffset };

export const Html = { attributeOf, bodyOf, childrenOf, elementsIn, innerOf, proseOf, read, textOf, titleOf };

import { blockAt, boxOf, hasClosest, isTyping, norm } from "./blocks.ts";
import { originIn } from "./element.ts";
import type { WebHit, WebSelection } from "./protocol.ts";

export interface PageBox {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

export interface PageSelection {
  block?: Element;
  /** The last line selected, in its own document's viewport, which is where the chip sits. */
  end: PageBox;
  quote: string;
  range: Range;
}

// A triple click ends the range on an empty box at the start of the next block, which is not where the words end.
const lastLine = (range: Range): PageBox => {
  const lines = [...range.getClientRects()].filter((line) => line.width > 0);
  const { bottom, left, right, top } = lines.at(-1) ?? range.getBoundingClientRect();
  return { bottom, left, right, top };
};

export const selectionIn = (doc: Document): PageSelection | undefined => {
  const selection = doc.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return undefined;
  const range = selection.getRangeAt(selection.rangeCount - 1);
  const quote = norm(selection.toString());
  const common = range.commonAncestorContainer;
  const host = hasClosest(common) ? common : common.parentElement;
  if (!quote || !host || isTyping(host)) return undefined;
  const start = range.startContainer.parentElement ?? undefined;
  return {
    block: blockAt(host) ?? boxOf(host) ?? blockAt(start),
    end: lastLine(range),
    quote,
    range: range.cloneRange(),
  };
};

/** What is selected in a page and the block it sits in, placed in the window rather than in the page's own frame. */
export const selectionOf = (doc: Document, hitOf: (el: Element) => WebHit | undefined): WebSelection | undefined => {
  const selection = selectionIn(doc);
  const hit = selection?.block && hitOf(selection.block);
  if (!selection || !hit) return undefined;
  const { x, y } = originIn(doc, document);
  const { bottom, left, right, top } = selection.end;
  return { end: { bottom: bottom + y, left: left + x, right: right + x, top: top + y }, hit, quote: selection.quote };
};

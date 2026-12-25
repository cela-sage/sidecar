import { oneLine } from "../../../shared/utils/text.ts";

export interface BlockAtOptions {
  /** The block lit now, kept while the pointer crosses the gap to the next one. */
  hot?: Element;
  wide?: boolean;
}

// What a container holds directly is a block too, so a thread anchored before picks got finer still finds its mark.
export const WALK = "body, main, section, article, .page, .panel, .stage";
export const OUTER = `html, ${WALK}`;
export const MEDIA = "img, svg, canvas, video, iframe";
export const SKIP = "script, style, template, noscript";
// Smaller than this a media element is an icon, which reads as part of its sentence.
const MEDIA_MIN = 32;

export const norm = (text = ""): string => oneLine(text);

export const displayOf = (el: Element): string => {
  return el.ownerDocument?.defaultView?.getComputedStyle(el).display ?? "block";
};

// An inline-block chip or link reads as part of its sentence, so only a box in the flow is a block.
const flows = (el: Element): boolean => {
  const display = displayOf(el);
  return !display.startsWith("inline") && display !== "contents";
};

export const sizable = (el: Element): boolean => {
  const { height, width } = el.getBoundingClientRect();
  return Math.min(height, width) >= MEDIA_MIN;
};

// Words in no box of their own are this box's, so it is the block a reader means.
const ownsText = (el: Element): boolean => {
  for (const child of el.childNodes) {
    if (child.nodeType === child.TEXT_NODE && norm(child.nodeValue ?? "")) return true;
    if (child.nodeType !== child.ELEMENT_NODE || !hasClosest(child)) continue;
    if (!child.matches(SKIP) && !child.matches(MEDIA) && !flows(child) && ownsText(child)) return true;
  }
  return false;
};

export const boxOf = (node: Element): Element | undefined => {
  let el: Element | undefined = node;
  while (el && !el.matches(OUTER) && !flows(el)) el = el.parentElement ?? undefined;
  return el && !el.matches(OUTER) ? el : undefined;
};

// A same-text wrapper is skipped, so ⌥ always lights something bigger than what it widens.
const outerOf = (el: Element): Element => {
  const words = norm(el.textContent);
  for (let up = el.parentElement; up && !up.matches(OUTER); up = up.parentElement) {
    if (flows(up) && norm(up.textContent) !== words) return up;
  }
  return el;
};

// The frame is a second realm, so `instanceof Element` from outside is always false; duck-typing is the only test.
export const hasClosest = (target: unknown): target is Element =>
  typeof target === "object" && !!target && "closest" in target && typeof target.closest === "function";

// A page is operated, so it owns real inputs; a letter typed into one is never a shortcut.
export const isTyping = (target: unknown): boolean =>
  hasClosest(target) && !!target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])");

// A margin between two paragraphs belongs to their wrapper, which would flash the whole of it.
const heldAcross = (around: Element | undefined, hot?: Element): Element | undefined => {
  return hot && around && !around.matches("html, body") && around.contains(hot) ? hot : undefined;
};

export const blockAt = (target: unknown, { hot, wide = false }: BlockAtOptions = {}): Element | undefined => {
  if (!hasClosest(target) || target.closest(SKIP)) return undefined;
  const media = target.closest(MEDIA);
  if (media && sizable(media)) return wide ? outerOf(media) : media;
  const box = boxOf(media ?? target);
  if (box && ownsText(box)) return wide ? outerOf(box) : box;
  if (wide && box && norm(box.textContent)) return box;
  return heldAcross(box ?? target.closest(OUTER) ?? undefined, hot);
};

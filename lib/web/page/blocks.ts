import { oneLine } from "../../../shared/utils/text.ts";

export interface BlockAtOptions {
  hot?: Element;
  wide?: boolean;
}

export const WALK = "body, main, section, article, .page, .panel, .stage";
export const OUTER = `html, ${WALK}`;
export const MEDIA = "img, svg, canvas, video, iframe";
export const SKIP = "script, style, template, noscript";
const MEDIA_MIN = 32;

export const norm = (text = ""): string => oneLine(text);

const settled = new Set<Document>();

// One pass can leave a skipped part pending in another, and Chromium ends the page on a style read then (electron/electron#56405).
const settle = (doc: Document): void => {
  if (settled.has(doc)) return;
  settled.add(doc);
  queueMicrotask(() => settled.delete(doc));
  const all = doc.querySelectorAll("*");
  for (const el of [...all, ...all]) el.getBoundingClientRect();
};

export const styleOf = (el: Element): CSSStyleDeclaration | undefined => {
  settle(el.ownerDocument);
  return el.ownerDocument.defaultView?.getComputedStyle(el);
};

export const isShown = (el: Element): boolean => {
  settle(el.ownerDocument);
  return el.checkVisibility();
};

export const displayOf = (el: Element): string => styleOf(el)?.display ?? "block";

const flows = (el: Element): boolean => {
  const display = displayOf(el);
  return !display.startsWith("inline") && display !== "contents";
};

export const sizable = (el: Element): boolean => {
  const { height, width } = el.getBoundingClientRect();
  return Math.min(height, width) >= MEDIA_MIN;
};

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

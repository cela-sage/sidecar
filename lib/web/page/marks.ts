import { boxOf, displayOf, MEDIA, norm, OUTER, sizable, SKIP, WALK } from "./blocks.ts";
import { rectIn } from "./element.ts";

export interface FrameAnchor {
  label: string;
  top: number;
}

export interface FrameBlock {
  height: number;
  top: number;
}

/** A block the frame can name as well as place, so a comment can outlive one render of it. */
export interface FrameMark extends FrameBlock {
  key: string;
  label: string;
  left: number;
  text: string;
  width: number;
}

export interface FramePending {
  id: string;
  left: number;
  replacement: string;
  top: number;
}

export interface Indexed {
  el: Element;
  key: string;
  label: string;
  text: string;
}

export interface MeasureOptions {
  /** The outermost document read, so a block in a nested frame is placed in that one's viewport. */
  root?: Document;
  scroll?: number;
}

// Mirrors labelOf() in the review layer: the anchor label is the host section's own heading.
const HOSTS = "section, article, figure, .panel, .stage";
const HEADINGS = "h1, h2, h3, h4";
const LABEL_MAX = 44;

const boxy = (el: Element): boolean => {
  const display = displayOf(el);
  return display !== "inline" && display !== "contents";
};

const wordsOf = (el: Element): string => {
  if (!el.matches(MEDIA)) return norm(el.textContent);
  const named = el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("alt");
  const src = el.getAttribute("src")?.split(/[?#]/)[0]?.split("/").pop();
  return norm(named || el.textContent || src || el.tagName.toLowerCase());
};

// A wrapper holding one block child with the same words is not a block of its own.
const tighten = (el: Element): Element => {
  let node = el;
  for (;;) {
    const [only] = node.children;
    if (node.children.length !== 1 || !only || !boxy(only)) return node;
    if (norm(node.textContent) !== norm(only.textContent)) return node;
    node = only;
  }
};

const labelOf = (el: Element): string => {
  return norm(el.closest(HOSTS)?.querySelector(HEADINGS)?.textContent).slice(0, LABEL_MAX);
};

export const readAnchors = (doc: Document, scroll: number): FrameAnchor[] => {
  const out: FrameAnchor[] = [];
  const seen = new Set<string>();
  for (const host of doc.querySelectorAll<HTMLElement>(HOSTS)) {
    const label = norm(host.querySelector(HEADINGS)?.textContent).slice(0, LABEL_MAX);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push({ label, top: host.getBoundingClientRect().top + scroll });
  }
  return out;
};

// The mirror of blockAt(), down to every box between the words and their container, since a pick this walk misses cannot be anchored.
export const indexBlocks = (doc: Document, indexed: Indexed[] = []): Indexed[] => {
  const held = new Set<Element>(indexed.map(({ el }) => el));
  const take = (el: Element): void => {
    if (held.has(el) || el.matches(SKIP)) return;
    const text = wordsOf(el);
    if (!text) return;
    held.add(el);
    indexed.push({
      el,
      key: `${indexed.length}:${el.tagName.toLowerCase()}`,
      label: labelOf(el) || text.slice(0, LABEL_MAX),
      text,
    });
  };
  for (const host of doc.querySelectorAll(WALK)) {
    for (const child of host.children) {
      if (!child.matches(OUTER)) take(tighten(child));
    }
  }
  const words = doc.createTreeWalker(doc.body ?? doc.documentElement, NodeFilter.SHOW_TEXT);
  for (let text = words.nextNode(); text; text = words.nextNode()) {
    const parent = text.parentElement;
    if (!parent || !norm(text.nodeValue ?? "") || parent.closest(`${SKIP}, svg`)) continue;
    for (let box = boxOf(parent); box && !held.has(box); box = box.parentElement ? boxOf(box.parentElement) : undefined)
      take(box);
  }
  for (const el of doc.querySelectorAll(MEDIA)) {
    if (!el.parentElement?.closest("svg") && sizable(el)) take(el);
  }
  return indexed;
};

export const measure = (indexed: Indexed[], { root, scroll = 0 }: MeasureOptions = {}): FrameMark[] => {
  return indexed.map(({ el, key, label, text }) => {
    const box = root ? rectIn(el, root) : el.getBoundingClientRect();
    return { height: box.height, key, label, left: box.left, text, top: box.top + scroll, width: box.width };
  });
};

export const indexedOf = (indexed: Indexed[], el: Element): Indexed | undefined => {
  return indexed.find((one) => one.el === el) ?? indexed.find((one) => el.contains(one.el));
};

export interface LocateOptions {
  indexed: Indexed[];
  doc: Document;
  hit?: { path: string; text: string };
}

export const locate = ({ indexed, doc, hit }: LocateOptions): Element | undefined => {
  if (!hit) return undefined;
  const want = hit.text.slice(0, 160);
  if (want) {
    const exact = indexed.filter((one) => one.text.slice(0, 160) === want);
    if (exact[0]) return exact[0].el;
    const head = want.slice(0, 60);
    const near = indexed.filter((one) => one.text.startsWith(head));
    if (near[0]) return near[0].el;
  }
  try {
    return hit.path ? (doc.querySelector(hit.path) ?? undefined) : undefined;
  } catch {
    return undefined;
  }
};

export const readPending = (doc: Document, scroll: number): FramePending[] => {
  const out: FramePending[] = [];
  const seen = new Set<string>();
  for (const del of doc.querySelectorAll("del[data-sc-edit]")) {
    const id = del.getAttribute("data-sc-edit") ?? "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const ins = doc.querySelector(`ins[data-sc-edit="${CSS.escape(id)}"]`);
    const box = (ins ?? del).getBoundingClientRect();
    out.push({ id, left: box.right, replacement: norm(ins?.textContent || undefined), top: box.top + scroll });
  }
  return out;
};

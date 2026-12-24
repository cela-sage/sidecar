<script lang="ts" setup>
import type { CommentBubble, CommentOffer, CommentTarget } from "~/composables/chrome/state";
import { blockAt, type PageBox, selectionIn } from "~~/lib/web/page/blocks";

const BLOCKS = "blockquote, figure, h1, h2, h3, h4, h5, h6, img, li, ol, p, pre, table, tr, ul";
const KINDS: Record<string, string> = {
  BLOCKQUOTE: "quote",
  H1: "heading",
  H2: "heading",
  H3: "heading",
  H4: "heading",
  H5: "heading",
  H6: "heading",
  IMG: "image",
  LI: "list item",
  OL: "list",
  P: "paragraph",
  PRE: "code block",
  TABLE: "table",
  TR: "table row",
  UL: "list",
};

interface Pointer {
  clientX: number;
  clientY: number;
  target: unknown;
}

const route = useRoute();
const chrome = useChrome();
const prompt = $prompt();

let lit: Element | undefined;
let seen: CommentTarget | undefined;
let pointer: Pointer | undefined;
let offered: CommentOffer | undefined;

const flatten = (text: string, max: number): string => {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
};

// A figure's bar holds its controls, so its words are those of what it shows, or the title of the frame it draws.
const wordsOf = (el: Element): string => {
  const parts = el.matches("figure") ? [...el.children].filter((one) => !one.matches("figcaption")) : [el];
  const words = parts.map((one) => (one instanceof HTMLElement ? one.innerText : one.textContent)).join(" ");
  return flatten(words, 280) || el.querySelector("iframe")?.title || "";
};

const kindOf = (el: Element, box: HTMLElement): string => {
  if (el === box) return box.dataset.cmt ?? "";
  if (el.matches("figure"))
    return el.querySelector(":scope > :not(figcaption) :is(iframe, svg)") ? "visual" : "code block";
  return KINDS[el.tagName] ?? "block";
};

// A cell reads with its row and a figure whole, so a code block or a visual is one pick, and ⌥ steps out to what holds it.
const blockIn = (box: HTMLElement, node: Element): Element => {
  const wide = chrome.comment.wide.value;
  const whole = node.closest("figure, tr");
  const narrow = whole ?? blockAt(node, { hot: lit, wide })?.closest(BLOCKS);
  const found = whole && wide ? whole.parentElement?.closest(BLOCKS) : narrow;
  return found && box.contains(found) ? found : box;
};

const describe = (el: Element): CommentTarget | undefined => {
  const box = el.closest<HTMLElement>("[data-cmt]");
  const kind = box?.dataset.cmt;
  if (!box || !kind) return undefined;
  const label = box.dataset.cmtLabel || flatten(box.innerText, 60);
  const tell = box.dataset.cmtTell || `On ${kind} “${label}”`;
  if (!("cmtBlocks" in box.dataset)) return { excerpt: box.dataset.cmtExcerpt, kind, label, tell };
  const words = wordsOf(el);
  return { excerpt: words, file: label, kind: kindOf(el, box), label: el === box ? label : flatten(words, 60), tell };
};

const target = (node: unknown): Element | undefined => {
  if (!(node instanceof Element)) return undefined;
  const box = node.closest<HTMLElement>("[data-cmt]") ?? undefined;
  return box && "cmtBlocks" in box.dataset ? blockIn(box, node) : box;
};

const fromFrame = (event: Event): boolean => {
  const node = event.target;
  return node instanceof HTMLIFrameElement || (node instanceof Element && !!node.closest("iframe"));
};

const relight = ({ clientX, clientY, target: node }: Pointer): void => {
  const el = target(node);
  if (el !== lit) {
    lit = el;
    seen = el && describe(el);
  }
  if (!lit || !seen) {
    if (!chrome.comment.pick.value) chrome.comment.light(undefined);
    return;
  }
  const box = lit.getBoundingClientRect();
  chrome.comment.light({
    height: box.height,
    label: `${seen.kind} · ${seen.label}`,
    left: box.left,
    top: box.top,
    width: box.width,
    x: Math.min(clientX + 14, window.innerWidth - 360),
    y: clientY + 16,
  });
};

const onMove = (event: MouseEvent): void => {
  pointer = { clientX: event.clientX, clientY: event.clientY, target: event.target };
  if (!chrome.comment.armed.value) return;
  if (fromFrame(event)) return;
  chrome.comment.widen(event.altKey);
  relight(pointer);
};

const withdraw = (): void => {
  chrome.comment.withdraw(offered);
  offered = undefined;
};

const isShown = (box: Element, end: PageBox): boolean => {
  for (let up = box.parentElement; up; up = up.parentElement) {
    if (!["auto", "scroll"].includes(getComputedStyle(up).overflowY)) continue;
    const pane = up.getBoundingClientRect();
    return end.bottom > pane.top && end.top < pane.bottom;
  }
  return true;
};

// The note keeps the passage's lines, which selectionIn flattens for a one-line excerpt.
const passageOf = (text: string): string =>
  text
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const bubbleOf = (box: HTMLElement, end: PageBox): CommentBubble | undefined => {
  for (const one of [box, ...box.querySelectorAll<HTMLElement>("[data-spot]")]) {
    const { bottom, left, right, top } = one.getBoundingClientRect();
    const { side, spot } = one.dataset;
    if (spot && end.top >= top && end.top < bottom)
      return { left, right, side: side === "mine" ? "mine" : "theirs", spot };
  }
  return undefined;
};

const offerSelection = (): void => {
  withdraw();
  const selection = selectionIn(document);
  const box = selection?.block?.closest<HTMLElement>("[data-cmt-blocks]");
  const found = box && describe(box);
  if (!selection || !box || !found || !isShown(box, selection.end)) return;
  const quote = passageOf(document.getSelection()?.toString() ?? "") || selection.quote;
  const spot = { ...found, excerpt: selection.quote, kind: "selection", message: box.dataset.cmtLabel, quote };
  offered = { bubble: bubbleOf(box, selection.end), end: selection.end, spot };
  chrome.comment.offer(offered);
};

// The selection settles after the release, so it is read on the next frame.
const onPointerUp = (): void => {
  requestAnimationFrame(offerSelection);
};

const onScroll = (): void => {
  if (offered) offerSelection();
};

const onSelection = (): void => {
  if (offered && document.getSelection()?.isCollapsed !== false) withdraw();
};

// pointer events fire before mouse events, so this is the only place a card's own drag can be stopped.
const onPointerDown = (event: PointerEvent): void => {
  if (!(event.target instanceof Element && event.target.closest("[data-region='select-ask']")))
    chrome.comment.offer(undefined);
  if (fromFrame(event)) return;
  if (!chrome.comment.armed.value || !target(event.target)) return;
  event.stopPropagation();
};

const onDown = (event: MouseEvent): void => {
  if (!chrome.comment.armed.value) return;
  if (fromFrame(event)) return;
  const el = target(event.target);
  const found = el && describe(el);
  if (!found) return;
  event.preventDefault();
  event.stopPropagation();
  chrome.comment.light(undefined);
  lit = undefined;
  chrome.comment.take(found);
};

// The element's own click would still fire after the popover opened over it.
const onClick = (event: MouseEvent): void => {
  if (fromFrame(event)) return;
  if (!chrome.comment.armed.value || !target(event.target)) return;
  event.preventDefault();
  event.stopPropagation();
};

// A target belongs to the conversation it was picked in, and the tray is keyed on that.
watch(() => route.fullPath, chrome.comment.disarm);

watch(chrome.comment.armed, (on) => {
  if (on) return;
  lit = undefined;
  seen = undefined;
});

// ⌥ changes what the resting pointer means, and nothing else would light the new block until it moved.
watch(chrome.comment.wide, () => {
  if (pointer && chrome.comment.armed.value) relight(pointer);
});

onMounted(() => {
  document.addEventListener("mousemove", onMove, true);
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("pointerup", onPointerUp, true);
  document.addEventListener("mousedown", onDown, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keyup", offerSelection, true);
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  document.addEventListener("selectionchange", onSelection);
  onScopeDispose(() => {
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("pointerup", onPointerUp, true);
    document.removeEventListener("mousedown", onDown, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keyup", offerSelection, true);
    document.removeEventListener("scroll", onScroll, true);
    document.removeEventListener("selectionchange", onSelection);
    withdraw();
  });
});
</script>

<template>
  <ChromeRings />
  <CommentChip v-if="chrome.comment.offered.value" :offer="chrome.comment.offered.value" />
  <ChromeNoteBox
    v-if="prompt.remarking?.at"
    :key="prompt.remarking.id ?? prompt.remarking.remark.quote"
    :remarking="prompt.remarking"
  />
</template>

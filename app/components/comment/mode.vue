<script lang="ts" setup>
import type { CommentTarget } from "~/composables/comment/spot";
import { blockAt } from "~~/lib/web/page/blocks";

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
const comment = $comment();
const { remark } = $composer();
usePassageNote();

let lit: Element | undefined;
let seen: CommentTarget | undefined;
let pointer: Pointer | undefined;

// A figure's bar holds its controls, so its words are those of what it shows, or the title of the frame it draws.
const wordsOf = (el: Element): string => {
  const parts = el.matches("figure") ? [...el.children].filter((one) => !one.matches("figcaption")) : [el];
  const words = parts.map((one) => (one instanceof HTMLElement ? one.innerText : one.textContent)).join(" ");
  return shorten(words, 280) || el.querySelector("iframe")?.title || "";
};

const kindOf = (el: Element, box: HTMLElement): string => {
  if (el === box) return box.dataset.cmt ?? "";
  if (el.matches("figure"))
    return el.querySelector(":scope > :not(figcaption) :is(iframe, svg)") ? "visual" : "code block";
  return KINDS[el.tagName] ?? "block";
};

// A cell reads with its row and a figure whole, so a code block or a visual is one pick, and ⌥ steps out to what holds it.
const blockIn = (box: HTMLElement, node: Element): Element => {
  const wide = comment.isWide;
  const whole = node.closest("figure, tr");
  const narrow = whole ?? blockAt(node, { hot: lit, wide })?.closest(BLOCKS);
  const found = whole && wide ? whole.parentElement?.closest(BLOCKS) : narrow;
  return found && box.contains(found) ? found : box;
};

const describe = (el: Element): CommentTarget | undefined => {
  const box = el.closest<HTMLElement>("[data-cmt]");
  const kind = box?.dataset.cmt;
  if (!box || !kind) return undefined;
  const label = box.dataset.cmtLabel || shorten(box.innerText, 60);
  const tell = box.dataset.cmtTell || `On ${kind} “${label}”`;
  if (!("cmtBlocks" in box.dataset)) return { excerpt: box.dataset.cmtExcerpt, kind, label, tell };
  const words = wordsOf(el);
  return {
    chat: box.dataset.cmtChat,
    excerpt: words,
    file: label,
    kind: kindOf(el, box),
    label: el === box ? label : shorten(words, 60),
    tell,
  };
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
    if (!comment.pick) comment.light(undefined);
    return;
  }
  const box = lit.getBoundingClientRect();
  comment.light({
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
  if (!comment.isArmed) return;
  if (fromFrame(event)) return;
  comment.isWide = event.altKey;
  relight(pointer);
};

// pointer events fire before mouse events, so this is the only place a card's own drag can be stopped.
const onPointerDown = (event: PointerEvent): void => {
  if (!(event.target instanceof Element && event.target.closest("[data-region='select-ask']")))
    comment.offer(undefined);
  if (fromFrame(event)) return;
  if (!comment.isArmed || !target(event.target)) return;
  event.stopPropagation();
};

const onDown = (event: MouseEvent): void => {
  if (!comment.isArmed) return;
  if (fromFrame(event)) return;
  const el = target(event.target);
  const found = el && describe(el);
  if (!found) return;
  event.preventDefault();
  event.stopPropagation();
  comment.light(undefined);
  lit = undefined;
  comment.take(found);
};

// The element's own click would still fire after the popover opened over it.
const onClick = (event: MouseEvent): void => {
  if (fromFrame(event)) return;
  if (!comment.isArmed || !target(event.target)) return;
  event.preventDefault();
  event.stopPropagation();
};

// A target belongs to the conversation it was picked in, and the tray is keyed on that.
watch(() => route.fullPath, comment.disarm);

watch(
  () => comment.isArmed,
  (on) => {
    if (on) return;
    lit = undefined;
    seen = undefined;
  },
);

// ⌥ changes what the resting pointer means, and nothing else would light the new block until it moved.
watch(
  () => comment.isWide,
  () => {
    if (pointer && comment.isArmed) relight(pointer);
  },
);

onMounted(() => {
  document.addEventListener("mousemove", onMove, true);
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("mousedown", onDown, true);
  document.addEventListener("click", onClick, true);
  onScopeDispose(() => {
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("mousedown", onDown, true);
    document.removeEventListener("click", onClick, true);
  });
});
</script>

<template>
  <ChromeRings />
  <CommentChip v-if="comment.offered" :offer="comment.offered" />
  <ChromeNoteBox v-if="remark.open" :key="remark.open.id" :remarking="remark.open" />
</template>

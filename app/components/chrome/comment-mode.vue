<script lang="ts" setup>
import { keycaps } from "@cela/design";
import type { CommentOffer, CommentTarget } from "~/composables/useChrome";
import { blockAt, type PageBox, selectionIn } from "~~/lib/web/page/blocks";

// Named in the banner itself, because a hint that only shows on hover is never found mid-pick.
const ALT = keycaps("alt").join("");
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
  if (!chrome.comment.armed.value || chrome.comment.spot.value) return;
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

const offerSelection = (): void => {
  if (chrome.comment.spot.value) return;
  withdraw();
  const selection = selectionIn(document);
  const box = selection?.block?.closest<HTMLElement>("[data-cmt-blocks]");
  const found = box && describe(box);
  if (!selection || !box || !found || !isShown(box, selection.end)) return;
  const { quote } = selection;
  offered = { end: selection.end, spot: { ...found, excerpt: quote, kind: "selection", quote, x: 0, y: 0 } };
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
  if (!chrome.comment.armed.value || chrome.comment.spot.value || !target(event.target)) return;
  event.stopPropagation();
};

const onDown = (event: MouseEvent): void => {
  if (!chrome.comment.armed.value || chrome.comment.spot.value) return;
  if (fromFrame(event)) return;
  const el = target(event.target);
  const found = el && describe(el);
  if (!found) return;
  event.preventDefault();
  event.stopPropagation();
  chrome.comment.light(undefined);
  lit = undefined;
  chrome.comment.open({
    ...found,
    x: Math.min(Math.max(12, event.clientX - 210), window.innerWidth - 432),
    y: Math.min(event.clientY + 14, window.innerHeight - 300),
  });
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
  if (pointer && chrome.comment.armed.value && !chrome.comment.spot.value) relight(pointer);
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
  <!-- Reading is not reviewing: the ring and the banner both belong to the explicit arm. -->
  <div v-if="chrome.comment.armed.value || chrome.comment.hover.value" class="armed" data-region="comment-mode">
    <p
      v-if="chrome.comment.armed.value"
      class="banner"
      data-region="comment-banner"
      data-tip="Cancel · {esc}"
      data-tip-align="center"
    >
      {{ chrome.comment.wide.value ? "Picking the box around it" : "Pick anything to comment on" }}
      <span class="hint">
        {{ chrome.comment.wide.value ? `Let go of ${ALT} for less` : `Hold ${ALT} for the box around it` }}
      </span>
    </p>

    <template v-if="chrome.comment.hover.value">
      <span
        class="ring"
        :data-selected="Boolean(chrome.comment.pick.value)"
        :style="{
          height: `${chrome.comment.hover.value.height}px`,
          left: `${chrome.comment.hover.value.left}px`,
          top: `${chrome.comment.hover.value.top}px`,
          width: `${chrome.comment.hover.value.width}px`,
        }"
      />
      <span
        class="chip"
        :style="{ left: `${chrome.comment.hover.value.x}px`, top: `${chrome.comment.hover.value.y}px` }"
        >{{ chrome.comment.hover.value.label }}</span
      >
    </template>
  </div>

  <ChromeCommentChip
    v-if="chrome.comment.offered.value && !chrome.comment.spot.value"
    :offer="chrome.comment.offered.value"
  />
  <ChromeCommentPopover v-if="chrome.comment.spot.value" :spot="chrome.comment.spot.value" />
</template>

<style scoped>
.armed {
  @apply pointer-events-none fixed inset-0 z-34;
}

/* The overlay lets the pointer through to pick, so the banner opts back in for its tip. */
.banner {
  @apply pointer-events-auto absolute top-16 left-1/2 m-0 inline-flex h-8.5 -translate-x-1/2 items-center gap-2.5 rounded-full bg-primary px-3.5 py-0 typo-caption-strong text-primary-content shadow-md;
}

.hint {
  @apply border-l border-l-primary-content/30 pl-2.5 font-normal opacity-80;
}

/* Drawn beside the element, never in a view's DOM; content-box puts the border outside the block on every side. */
.ring {
  @apply absolute -m-0.5 box-content block rounded-md border-2 border-primary;
}

.chip {
  @apply absolute inline-flex h-6.5 max-w-85 items-center truncate rounded-lg bg-fg px-2.5 py-0 font-mono typo-meta-strong text-canvas;
}

.ring[data-selected="true"] {
  @apply outline-2 outline-offset-2 outline-primary;
}
</style>

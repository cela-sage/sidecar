<script lang="ts" setup>
import { ErrorLine } from "@cela/design";
import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { EditorContent } from "@tiptap/vue-3";
import { useEventListener, useResizeObserver } from "@vueuse/core";
import { useEditorFile } from "~/composables/editor/file";
import { spotOf, type CommentOffer, type CommentOwner } from "~/composables/chrome/state";
import type { FrameHit, FrameMark } from "~/types/frame";
import { Proposal } from "~/utils/editor";
import { kOf } from "~~/lib/web/page/keys";

const {
  canAsk = false,
  file,
  inset = 0,
  slug,
} = defineProps<{ canAsk?: boolean; file?: string; inset?: number; slug: string }>();

const emit = defineEmits<{ marks: [marks: FrameMark[]]; unmapped: [] }>();

interface Piece {
  el: HTMLElement;
  key: string;
  label: string;
  text: string;
}

const LABEL_MAX = 44;
const LISTS = new Set(["bulletList", "orderedList"]);

const chrome = useChrome();
const artifact = $artifact();
const root = useTemplateRef<HTMLElement>("root");

let raf = 0;

const owner = (): CommentOwner => ({ canAsk, file, slug });

const isTypingKey = (event: KeyboardEvent): boolean =>
  !event.metaKey &&
  !event.ctrlKey &&
  !event.altKey &&
  (event.key.length === 1 || event.key === "Backspace" || event.key === "Enter");

// A thread is placed by its quote and then by its section's label, which an h1 or h2 opens, as on the read page.
const piecesOf = (view: Editor): Piece[] => {
  const pieces: Piece[] = [];
  const add = (piece: Omit<Piece, "key">): void =>
    void pieces.push({ ...piece, key: `${pieces.length}:${piece.el.tagName.toLowerCase()}` });
  let section = "";
  let offset = 0;
  for (const node of view.state.doc.children) {
    const el = view.view.nodeDOM(offset);
    offset += node.nodeSize;
    if (!(el instanceof HTMLElement)) continue;
    if (node.type.name === "heading" && Number(node.attrs.level) <= 2) section = node.textContent.slice(0, LABEL_MAX);
    const label = section || node.textContent.slice(0, LABEL_MAX);
    add({ el, label, text: node.textContent });
    if (!LISTS.has(node.type.name)) continue;
    for (const item of el.querySelectorAll<HTMLElement>(":scope > li"))
      add({ el: item, label, text: item.textContent ?? "" });
  }
  return pieces;
};

const pieceAt = (view: Editor, pos: number): Piece | undefined => {
  const { node } = view.view.domAtPos(pos);
  const inside = view.state.selection instanceof NodeSelection ? view.view.nodeDOM(pos) : node;
  return piecesOf(view)
    .toReversed()
    .find(({ el }) => !!inside && el.contains(inside));
};

const hitOf = ({ el, key, label, text }: Piece): FrameHit => {
  const box = el.getBoundingClientRect();
  const base = root.value?.getBoundingClientRect();
  return {
    height: box.height,
    key,
    label,
    left: box.left - (base?.left ?? 0),
    path: el.tagName.toLowerCase(),
    text,
    top: box.top - (base?.top ?? 0),
    viewLeft: box.left,
    viewTop: box.top,
    width: box.width,
  };
};

const offerOf = (view: Editor): CommentOffer | undefined => {
  const { selection } = view.state;
  const piece = selection.empty ? undefined : pieceAt(view, selection.from);
  if (!piece) return undefined;
  const quote =
    selection instanceof NodeSelection
      ? selection.node.textContent || selection.node.type.name
      : view.state.doc.textBetween(selection.from, selection.to, " ");
  const { bottom, left, right, top } = view.view.coordsAtPos(selection.to);
  return { end: { bottom, left, right, top }, spot: spotOf({ hit: hitOf(piece), owner: owner(), quote }) };
};

// ⌘⇧K notes the selection, or the block the caret is in, so a drawing or a card a selection cannot reach takes a note too.
const note = (event: KeyboardEvent): boolean => {
  if (isTypingKey(event)) artifact.isTyping = true;
  if (kOf(event) !== "comment") return false;
  event.stopPropagation();
  noteHere();
  return true;
};

const { editor, failure, refresh, save, settle, unread } = useEditorFile({
  editorProps: { handleKeyDown: (_view, event) => note(event) },
  slug: () => slug,
  unmapped: () => emit("unmapped"),
  unreadable: "The document could not be read.",
});

const measure = (): void => {
  raf = 0;
  const view = editor.value;
  if (!view) return;
  emit("marks", piecesOf(view).map(hitOf));
};

const schedule = (): void => {
  if (!raf) raf = requestAnimationFrame(measure);
};

watch(editor, (view, _, onCleanup) => {
  if (!view) return;
  view.on("transaction", schedule);
  onCleanup(() => view.off("transaction", schedule));
});

useResizeObserver(root, schedule);
useEventListener(window, "scroll", schedule, { capture: true, passive: true });
useEventListener(window, "pointermove", () => {
  artifact.isTyping = false;
});

// The toolbar's Comment and ⌘⇧K offer the selection and take it in the same step, so both open one note box and no chip shows.
const noteHere = (): void => {
  const view = editor.value;
  const at = view && offerOf(view);
  if (at) chrome.comment.offer(at);
  if (chrome.comment.openOffer() || !view) return;
  const piece = pieceAt(view, view.state.selection.from);
  if (!piece) return;
  const hit = hitOf(piece);
  chrome.comment.select(hit);
  chrome.comment.take(spotOf({ hit, owner: owner() }));
};

onMounted(() => {
  artifact.note = noteHere;
});

onBeforeUnmount(() => {
  if (raf) cancelAnimationFrame(raf);
  artifact.isTyping = false;
  if (artifact.note === noteHere) artifact.note = undefined;
});

const revert = (): boolean => {
  let id = "";
  editor.value?.state.doc.descendants((node) => {
    if (!id && node.type.name === Proposal.name) id = String(node.attrs.id);
    return !id;
  });
  if (id) void settle({ action: "revert", id });
  return !!id;
};

defineExpose({ element: (): HTMLElement | undefined => root.value ?? undefined, refresh, revert, save });
</script>

<template>
  <div ref="root" class="document" data-region="artifact-page" :style="{ '--inset': `${inset}px` }">
    <p v-if="unread" class="state">{{ unread }}</p>
    <template v-else>
      <ErrorLine v-if="failure" class="failure" :text="failure" />
      <EditorContent class="page" :editor="editor" />
      <EditorHandles v-if="editor" :editor="editor" />
      <EditorMenuSlash v-if="editor" :editor="editor" />
      <EditorMenuToolbar v-if="editor" :editor="editor" @comment="noteHere" />
    </template>
  </div>
</template>

<style scoped>
.failure {
  @apply sticky top-0 z-10 bg-canvas px-6 py-2;
}

/* In the middle while that leaves the inset clear, else as far from the end as the inset asks, less the page's own padding. */
.document {
  @apply relative ms-auto me-[max(0px,calc((100%-var(--page-w))/2),calc(var(--inset)-var(--spacing)*16))] flex max-w-(--page-w) flex-col px-16 py-8;
}

.state {
  @apply state-line text-center text-danger;
}

.page :deep(.tiptap) {
  @apply flex flex-col gap-2 ink-text-body-lg outline-none;
}

/* The page's type stops at a block's own drawing, such as a card, which draws the way the chat draws it. */
.page :deep(.tiptap h1:not([data-drawing] *)) {
  @apply m-0 ink-text-title font-medium;
}

.page :deep(.tiptap h2:not([data-drawing] *)) {
  @apply m-0 mt-5 ink-text-heading;
}

.page :deep(.tiptap h3:not([data-drawing] *)) {
  @apply m-0 mt-3 ink-text-subheading;
}

.page :deep(.tiptap p:not([data-drawing] *)) {
  @apply m-0;
}

.page :deep(.tiptap ul:not([data-drawing] *)),
.page :deep(.tiptap ol:not([data-drawing] *)) {
  @apply m-0 flex flex-col gap-1 pl-5;
}

.page :deep(.tiptap ul:not([data-drawing] *)) {
  @apply list-disc;
}

.page :deep(.tiptap ol:not([data-drawing] *)) {
  @apply list-decimal;
}

.page :deep(.tiptap ul[data-type="taskList"]:not([data-drawing] *)) {
  @apply list-none pl-0;
}

.page :deep(.tiptap blockquote:not([data-drawing] *)) {
  @apply m-0 border-l-2 border-l-line-strong pl-3.5 text-ink-secondary;
}

.page :deep(.tiptap pre:not([data-drawing] *)) {
  @apply m-0 overflow-x-auto rounded-xl bg-surface-raised px-3.5 py-2.5 ink-text-meta font-mono text-ink-secondary;
}

.page :deep(.tiptap :not(pre) > code:not([data-drawing] *)) {
  @apply rounded-sm bg-surface-raised box-decoration-clone px-1 font-mono;
}

.page :deep(.tiptap .path-part) {
  @apply whitespace-nowrap;
}

.page :deep(.tiptap img:not([data-drawing] *)) {
  @apply max-w-full rounded-xl;
}

.page :deep(.tiptap a:not([data-drawing] *)) {
  @apply text-ink underline;
}

.page :deep(.tiptap [data-ink="command"]) {
  @apply rounded-sm bg-surface-raised px-1.5 py-0.5 ink-text-caption font-mono text-ink;
}

.page :deep(.tiptap .ProseMirror-selectednode) {
  @apply outline-2 outline-offset-2 outline-focus-ring;
}

.page :deep(.tiptap hr:not([data-drawing] *)) {
  @apply my-2 border-0 border-t border-t-line;
}

.page :deep(.tiptap [data-columns]) {
  @apply grid auto-cols-fr grid-flow-col gap-5;
}

.page :deep(.tiptap [data-column]) {
  @apply flex min-w-0 flex-col gap-2;
}

/* A toned word takes the colour the ticket editor gives it. */
.page :deep(.tiptap span[data-tone="error"]) {
  @apply text-danger;
}

.page :deep(.tiptap span[data-tone="success"]) {
  @apply text-success;
}
</style>

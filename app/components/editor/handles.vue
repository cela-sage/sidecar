<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { useEventListener } from "@vueuse/core";

const { editor } = defineProps<{ editor: Editor }>();

interface Held {
  pos: number;
  top: number;
}

// The handles sit beside a block's first line, as InkDocBlocks draws them.
const LINE = 2;

const artifact = $artifact();
const box = useTemplateRef<HTMLElement>("box");
const held = shallowRef<Held>();
const isDragging = ref(false);

let pointer: PointerEvent | undefined;
let raf = 0;

const topOf = (pos: number): number => {
  const $at = editor.state.doc.resolve(pos);
  return $at.depth ? $at.before(1) : pos;
};

// The block is read at the text's left edge, so a pointer in the gutter still finds the block beside it.
const heldAt = ({ clientY }: PointerEvent): Held | undefined => {
  const { view } = editor;
  const page = view.dom.getBoundingClientRect();
  const isBeside = clientY >= page.top && clientY <= page.bottom;
  const at = isBeside ? (view.posAtCoords({ left: page.left + 1, top: clientY }) ?? undefined) : undefined;
  const pos = at ? topOf(at.inside >= 0 ? at.inside : at.pos) : -1;
  const el = pos >= 0 ? view.nodeDOM(pos) : undefined;
  const base = box.value?.parentElement?.getBoundingClientRect();
  return el instanceof HTMLElement && base ? { pos, top: el.getBoundingClientRect().top - base.top + LINE } : undefined;
};

const follow = (): void => {
  raf = 0;
  if (pointer && !isDragging.value) held.value = heldAt(pointer);
};

const track = (event: PointerEvent): void => {
  pointer = event;
  if (!raf) raf = requestAnimationFrame(follow);
};

const leave = (): void => {
  if (!isDragging.value) held.value = undefined;
};

// A press on + opens the slash menu on a new line below, or in the block itself when it is an empty line.
const add = (): void => {
  const at = held.value;
  const node = at && editor.state.doc.nodeAt(at.pos);
  if (!at || !node) return;
  const slash = { type: "text", text: "/" };
  if (node.type.name === "paragraph" && !node.content.size) {
    editor
      .chain()
      .focus()
      .insertContentAt(at.pos + 1, slash)
      .setTextSelection(at.pos + 2)
      .run();
    return;
  }
  const end = at.pos + node.nodeSize;
  editor
    .chain()
    .focus()
    .insertContentAt(end, { type: "paragraph", content: [slash] })
    .setTextSelection(end + 2)
    .run();
};

const pick = (): void => {
  const at = held.value;
  if (at) editor.chain().focus().setNodeSelection(at.pos).run();
};

// The block travels as the editor's own drag, so a drop anywhere in the page moves it with its marks and its bytes.
const lift = (event: DragEvent): void => {
  const at = held.value;
  const { view } = editor;
  if (!at || !event.dataTransfer) return;
  const selection = NodeSelection.create(view.state.doc, at.pos);
  view.dispatch(view.state.tr.setSelection(selection));
  const slice = selection.content();
  const { dom, text } = view.serializeForClipboard(slice);
  event.dataTransfer.clearData();
  event.dataTransfer.setData("text/html", dom.innerHTML);
  event.dataTransfer.setData("text/plain", text);
  event.dataTransfer.effectAllowed = "copyMove";
  const el = view.nodeDOM(at.pos);
  if (el instanceof HTMLElement) event.dataTransfer.setDragImage(el, 0, 0);
  view.dragging = { move: true, slice };
  isDragging.value = true;
};

const land = (): void => {
  const { view } = editor;
  view.dragging = null; // external contract: ProseMirror reads null as no drag in flight
  isDragging.value = false;
  held.value = undefined;
};

useEventListener(() => box.value?.parentElement, "pointermove", track, { passive: true });
useEventListener(() => box.value?.parentElement, "pointerleave", leave);

onBeforeUnmount(() => {
  if (raf) cancelAnimationFrame(raf);
});
</script>

<template>
  <div
    v-show="held && !artifact.isTyping"
    ref="box"
    class="handles"
    data-region="block-handles"
    :style="{ top: `${held?.top ?? 0}px` }"
  >
    <Tooltip label="Add a block below">
      <button aria-label="Add a block below" class="handle" type="button" @click="add">
        <Icon name="plus" :size="14" />
      </button>
    </Tooltip>
    <Tooltip label="Drag to move, click to select">
      <button
        aria-label="Drag to move, click to select"
        class="handle grip"
        draggable="true"
        type="button"
        @click="pick"
        @dragend="land"
        @dragstart="lift"
      >
        <Icon name="grip" :size="14" />
      </button>
    </Tooltip>
  </div>
</template>

<style scoped>
.handles {
  @apply absolute left-4.5 flex items-center gap-0.5 text-ink-tertiary;
}

.handle {
  @apply grid size-5 cursor-pointer place-items-center rounded-xs border-0 bg-transparent p-0 text-current transition-colors duration-instant ease-out hover:bg-surface-raised hover:text-ink;
}

.grip {
  @apply cursor-grab active:cursor-grabbing;
}
</style>

<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import { NodeViewContent, NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";

const props = defineProps(nodeViewProps);

const isOpen = ref(false);

const title = computed(() => String(props.node.attrs.title ?? ""));

const isCaretIn = (): boolean => {
  const at = props.getPos();
  const { from, to } = props.editor.state.selection;
  return typeof at === "number" && from > at && to < at + props.node.nodeSize;
};

// A toggle opens folded, the way a trace folds, and the caret reaching its body by any key unfolds it.
const follow = (): void => {
  if (isCaretIn()) isOpen.value = true;
};

const name = (event: Event): void => {
  if (props.editor.isEditable && event.target instanceof HTMLInputElement)
    props.updateAttributes({ title: event.target.value });
};

const enter = (): void => {
  const at = props.getPos();
  if (typeof at !== "number") return;
  isOpen.value = true;
  props.editor.commands.focus(at + 2);
};

onMounted(() => props.editor.on("selectionUpdate", follow));

onBeforeUnmount(() => props.editor.off("selectionUpdate", follow));
</script>

<template>
  <NodeViewWrapper class="toggle" :data-open="isOpen">
    <div class="row" contenteditable="false">
      <Tooltip :label="isOpen ? 'Fold' : 'Unfold'">
        <button
          :aria-expanded="isOpen"
          :aria-label="isOpen ? 'Fold' : 'Unfold'"
          class="chevron"
          type="button"
          @click="isOpen = !isOpen"
          @mousedown.prevent.stop
        >
          <Icon name="chevronRight" :size="14" />
        </button>
      </Tooltip>
      <input class="title" placeholder="Toggle" :value="title" @input="name" @keydown.enter.prevent="enter" />
    </div>
    <NodeViewContent v-show="isOpen" class="body" />
  </NodeViewWrapper>
</template>

<style scoped>
.toggle {
  @apply flex flex-col gap-2;
}

.row {
  @apply flex items-center gap-3;
}

/* Kept as the document's furniture, on Ink's fill, radius and focus ring. */
.chevron {
  @apply grid size-3.5 flex-none cursor-pointer place-items-center rounded-xs border-0 bg-transparent p-0 text-ink-tertiary transition-[transform,background-color] duration-quick ease-out hover:bg-surface-raised hover:text-ink;
}

.toggle[data-open="true"] .chevron {
  @apply rotate-90;
}

.title {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 text-ink outline-none placeholder:text-ink-tertiary;
  font: inherit;
}

.body {
  @apply flex flex-col gap-2 pl-6.5;
}
</style>

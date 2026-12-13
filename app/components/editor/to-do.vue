<script lang="ts" setup>
import { Icon } from "@cela/design";
import { NodeViewContent, NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";

const props = defineProps(nodeViewProps);

const isDone = computed(() => !!props.node.attrs.checked);

// The editor turns editable after its blocks are drawn, so a tick asks it at the press.
const tick = (): void => {
  if (props.editor.isEditable) props.updateAttributes({ checked: !isDone.value });
};
</script>

<template>
  <NodeViewWrapper as="li" class="to-do" :data-done="isDone">
    <button
      :aria-label="isDone ? 'Mark as not done' : 'Mark as done'"
      :aria-pressed="isDone"
      class="check"
      contenteditable="false"
      :data-done="isDone"
      type="button"
      @click="tick"
      @mousedown.prevent
    >
      <Icon v-if="isDone" name="check" :size="12" />
    </button>
    <NodeViewContent as="div" class="text" />
  </NodeViewWrapper>
</template>

<style scoped>
.to-do {
  @apply flex gap-2.5;
}

/* The board draws the empty box on surface-raised alone, which reads faint in dark, so it takes the line that meets 3:1. */
.check {
  @apply mt-1 box-border grid size-4 flex-none cursor-pointer place-items-center rounded-xs border border-line-strong bg-surface-raised p-0 text-ink;
}

.check[data-done="true"] {
  @apply border-ink bg-ink text-canvas;
}

.text {
  @apply flex min-w-0 flex-1 flex-col gap-1;
}

.to-do[data-done="true"] > .text > :first-child {
  @apply text-ink-tertiary line-through;
}
</style>

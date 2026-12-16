<script lang="ts" setup>
import { Checkbox } from "@cela/design";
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
    <Checkbox
      :checked="isDone"
      class="check"
      contenteditable="false"
      :label="isDone ? 'Mark as not done' : 'Mark as done'"
      @mousedown.prevent
      @update:checked="tick"
    />
    <NodeViewContent as="div" class="text" />
  </NodeViewWrapper>
</template>

<style scoped>
.to-do {
  @apply flex gap-2.5;
}

.check {
  @apply mt-1;
}

.text {
  @apply flex min-w-0 flex-1 flex-col gap-1;
}

.to-do[data-done="true"] > .text > :first-child {
  @apply text-ink-tertiary line-through;
}
</style>

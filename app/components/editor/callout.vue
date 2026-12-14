<script lang="ts" setup>
import { Icon } from "@cela/design";
import { NodeViewContent, NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";

const props = defineProps(nodeViewProps);

const tone = computed(() => String(props.node.attrs.tone ?? "") || undefined);
</script>

<template>
  <NodeViewWrapper class="callout" :data-tone="tone">
    <span class="mark" contenteditable="false">
      <Icon :name="tone === 'success' ? 'circleCheck' : 'circleAlert'" />
    </span>
    <NodeViewContent class="body" />
  </NodeViewWrapper>
</template>

<style scoped>
/* A callout's tone colours its mark the way the ticket editor colours a toned word. */
.callout {
  @apply flex gap-2.5 rounded-lg bg-surface-raised px-3.5 py-3;
}

.mark {
  @apply mt-1 flex-none text-ink-secondary;
}

.callout[data-tone="error"] .mark {
  @apply text-danger;
}

.callout[data-tone="warning"] .mark {
  @apply text-ink;
}

.callout[data-tone="success"] .mark {
  @apply text-success;
}

.body {
  @apply flex min-w-0 flex-1 flex-col gap-2;
}
</style>

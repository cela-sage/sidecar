<script lang="ts" setup>
import { Table } from "@cela/design";
import { NodeViewContent, NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";

defineProps(nodeViewProps);
</script>

<template>
  <NodeViewWrapper class="table">
    <Table>
      <NodeViewContent as="tbody" />
    </Table>
  </NodeViewWrapper>
</template>

<style scoped>
/* Markdown keeps a table's head as its first row inside the body, so that row takes the look Ink gives a thead. */
.table :deep(tr:first-child > th) {
  @apply border-t-0 pt-0 pb-3 align-bottom ink-label text-ink-tertiary;
}

.table :deep(.selectedCell) {
  @apply bg-surface-raised;
}
</style>

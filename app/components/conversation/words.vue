<script lang="ts" setup>
import type { Cast } from "~/utils/channel/cast";

const { cast, conversation, shown, turn, value } = defineProps<{
  cast?: Cast;
  conversation?: string;
  /** How many of its blocks show before the rest is asked for. */
  shown?: number;
  /** The turn that said it, whose commands can be run from here. */
  turn?: string;
  value: string;
}>();
</script>

<template>
  <MarkdownMessage
    :can-run="!!turn"
    :cast="cast"
    class="words"
    :conversation="conversation"
    :shown="shown"
    :turn="turn"
    :value="value"
  />
</template>

<style scoped>
.words {
  --prose-gap: --spacing(2.5);
  @apply ink-text-body-lg;
}

/* What a message carries sits in the bubble edge to edge, a step under it. */
.words :deep(:is(figure, .ink-table, .prose > * > pre)) {
  @apply -mx-2.5 rounded-xl border-0 bg-surface;
}

.words :deep(.ink-table) {
  @apply max-w-none px-3.5 py-1 ink-text-body;
}

.words :deep(.ink-table__grid :is(td, th)) {
  @apply py-2;
}

.words :deep(.comark-content > :is(figure, .ink-table, pre):last-child) {
  @apply -mb-0.5;
}
</style>

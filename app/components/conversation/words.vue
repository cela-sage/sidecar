<script lang="ts" setup>
import type { Cast } from "~/utils/channel/cast";

const { above, cast, conversation, turn, value } = defineProps<{
  above?: string;
  cast?: Cast;
  conversation?: string;
  turn?: string;
  value: string;
}>();
</script>

<template>
  <MarkdownMessage :above="above" :cast="cast" class="words" :conversation="conversation" :turn="turn" :value="value" />
</template>

<style scoped>
.words {
  --prose-gap: --spacing(2.5);
  @apply ink-text-body-lg;
}

.words :deep(:is(figure, .ink-table, .prose > * > pre)) {
  @apply -mx-2 rounded-lg border-0 bg-surface;
}

.words:has(:is(figure, .ink-table))::before {
  @apply block w-102 max-w-full content-[""];
}

.words :deep(.ink-table) {
  @apply max-w-none px-3 py-1 ink-text-body;
}

.words :deep(.ink-table__grid :is(thead, tbody:not(.ink-table__floor)) :is(td, th)) {
  @apply py-2;
}

.words :deep(.comark-content > :is(figure, .ink-table, pre):last-child) {
  @apply -mb-0.5;
}

.words :deep(:is(.raw, .comark-content > p:last-child)),
.words :deep(.comark-content > :is(ul, ol):last-child li:last-child:not(:has(:is(p, ul, ol)))),
.words :deep(.comark-content > :is(ul, ol):last-child li:last-child > p:last-child) {
  @apply stamp-room;
}

.words :deep(.comark-content:not(:has(> :is(p, ul, ol):last-child))) {
  @apply pb-(--stamp-line,0px);
}
</style>

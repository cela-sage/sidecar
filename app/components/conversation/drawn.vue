<script lang="ts" setup>
import type { ProseWritten } from "~/utils/markdown/keys";

const written = defineProps<ProseWritten>();
</script>

<template>
  <MarkdownMessage v-bind="written" class="drawn" is-framed piece="attached" />
</template>

<style scoped>
.drawn {
  --ink-secondary: color-mix(in srgb, var(--ink) 80%, transparent);
  --ink-tertiary: color-mix(in srgb, var(--ink) 68%, transparent);
  --line: color-mix(in srgb, var(--ink) 14%, transparent);
  --prose-gap: --spacing(2.5);
  @apply pb-(--stamp-line,0px) ink-text-body;
}

/* The bubble is the box, so what it holds lays down its own. */
.drawn :deep(:is(.callout, .code, .ink-brief, .ink-diff, .ink-term, .visual)) {
  @apply m-0 max-w-none rounded-none border-0 bg-transparent p-0;
}

.drawn :deep(.visual[data-holds="panel"] iframe) {
  @apply rounded-none;
}

.drawn :deep(:is(.code .bar, .ink-diff__file, .ink-term__head)) {
  @apply border-0 bg-transparent px-0;
}

.drawn :deep(.ink-term__out) {
  @apply px-0 pt-1 pb-0;
}

.drawn :deep(.code .bar) {
  @apply h-7;
}

.drawn :deep(.code .body) {
  @apply px-0 pt-1 pb-0;
}

.drawn :deep(.ink-diff) {
  @apply overflow-visible;
}

.drawn :deep(.ink-diff__body) {
  @apply -mx-4;
}

.drawn :deep(.ink-table) {
  @apply max-w-none;
}

.drawn :deep(.ink-table__grid :is(thead, tbody:not(.ink-table__floor)) :is(td, th)) {
  @apply py-2;
}

.drawn :deep(.ink-brief) {
  @apply gap-3;
}

.drawn :deep(.ink-brief__title) {
  @apply ink-text-body-strong;
}
</style>

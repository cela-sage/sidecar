<script lang="ts" setup>
import type { ProseWritten } from "~/utils/markdown/keys";

const written = defineProps<ProseWritten>();
</script>

<template>
  <MarkdownMessage v-bind="written" class="words" piece="words" />
</template>

<style scoped>
.words {
  --prose-gap: --spacing(2.5);
  @apply ink-text-body-lg;
}

.words :deep(:is(h1, h2, h3, h4, h5, h6)) {
  @apply mt-0 mb-(--prose-gap) ink-text-body-lg font-medium;
}

.words :deep(pre) {
  @apply rounded-lg border-0 bg-surface;
}

.words :deep(.comark-content > .bare) {
  @apply -mx-(--bleed,0px);
}

.words :deep(.comark-content > .bare:last-child) {
  @apply -mb-0.5;
}

.words:last-of-type :deep(:is(.raw, .comark-content > :is(p, h1, h2, h3, h4, h5, h6):last-child)),
.words:last-of-type :deep(.comark-content > :is(ul, ol):last-child li:last-child:not(:has(:is(p, ul, ol)))),
.words:last-of-type :deep(.comark-content > :is(ul, ol):last-child li:last-child > p:last-child) {
  @apply stamp-room;
}

.words:last-of-type :deep(.comark-content:not(:has(> :is(p, ul, ol, h1, h2, h3, h4, h5, h6):last-child))) {
  @apply pb-(--stamp-line,0px);
}
</style>

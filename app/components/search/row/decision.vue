<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { DecisionResult } from "~~/shared/types/search";

const { result } = defineProps<{ result: DecisionResult }>();
</script>

<template>
  <Icon class="lead" name="check" :size="14" />
  <span class="decision">
    <span class="head">
      <span class="question"><SearchRowHits :line="result.question" /></span>
      <SearchRowMeaning v-if="result.byMeaning" />
      <time class="at">{{ When.stamp(result.at) }}</time>
    </span>
    <span class="line">
      <span class="who">{{ result.who }}:</span>
      {{ " " }}
      <SearchRowHits :line="result.line" />
    </span>
  </span>
</template>

<style scoped>
.lead {
  @apply mt-0.75 w-6 flex-none text-ink-secondary;
}

.decision {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.head {
  @apply flex min-w-0 items-baseline gap-1.5;
}

.question {
  @apply min-w-0 flex-1 truncate ink-text-body text-ink;
}

.at {
  @apply flex-none ink-text-caption text-ink-tertiary tabular-nums;
}

.line {
  @apply line-clamp-2 ink-text-body leading-snug text-pretty whitespace-pre-line text-ink-secondary;
}

.who {
  @apply font-medium text-ink;
}
</style>

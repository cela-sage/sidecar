<script lang="ts" setup>
import type { WorkedTurn } from "~~/shared/types/turn";

const { worked } = defineProps<{ worked: WorkedTurn }>();
</script>

<template>
  <div class="worked" data-region="turn-worked">
    <span class="line">{{ TurnFigures.workedLine(worked) }}</span>
    <span class="tip" role="tooltip">{{ TurnFigures.workedTip(worked) }}</span>
  </div>
</template>

<style scoped>
.worked {
  @apply relative w-max max-w-full;
}

.line {
  @apply cursor-default typo-mono-micro leading-4 font-normal text-muted tabular-nums;
}

.tip {
  @apply invisible absolute bottom-full left-0 z-30 mb-1.5 box-border w-max max-w-105 rounded-lg bg-fg px-2.25 py-1.5 typo-caption leading-snug whitespace-pre-line text-canvas opacity-0;
  transition: opacity var(--duration-press) var(--ease-out);
}

.line:hover + .tip {
  @apply visible opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .tip {
    transition: none;
  }
}
</style>

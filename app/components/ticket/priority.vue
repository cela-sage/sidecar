<script lang="ts" setup>
import type { Priority } from "~~/shared/types/workstream/state";

const { level } = defineProps<{ level: Priority }>();
</script>

<template>
  <span class="bars" :aria-label="`Priority, ${level}`" :data-level="level" role="img"><i /><i /><i /></span>
</template>

<style scoped>
.bars {
  @apply inline-flex h-3 flex-none items-end gap-px;
}

.bars i {
  @apply h-2/5 w-0.75 rounded-xs bg-line-strong;
}

.bars i:nth-child(2) {
  @apply h-2/3;
}

.bars i:nth-child(3) {
  @apply h-full;
}

.bars[data-level="low"] i:nth-child(1),
.bars[data-level="normal"] i:nth-child(-n + 2),
.bars[data-level="high"] i {
  @apply bg-ink-secondary;
}

.bars[data-level="urgent"] i {
  @apply bg-danger;
}
</style>

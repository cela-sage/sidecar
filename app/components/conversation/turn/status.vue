<script lang="ts" setup>
import { Check } from "@lucide/vue";
import type { BoardStatus } from "~~/shared/types/turn";

const { status } = defineProps<{ status: BoardStatus }>();
</script>

<template>
  <UiIcon v-if="status === 'completed'" class="tick" :icon="Check" size="xs" />
  <span v-else class="square" aria-hidden="true" :data-status="status" />
</template>

<style scoped>
.square {
  @apply box-border size-2 flex-none rounded-xs border border-line-strong;
}

.square[data-status="in_progress"] {
  @apply border-0 bg-invert;
}

.tick {
  @apply -mx-px size-2.5 flex-none text-ink-tertiary;
}
</style>

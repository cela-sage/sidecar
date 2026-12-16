<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { BoardStatus } from "~~/shared/types/board";

const { status } = defineProps<{ status: BoardStatus }>();
</script>

<template>
  <Icon v-if="status === 'completed'" class="tick" name="check" :size="12" />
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

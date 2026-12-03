<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { WorkedTurn } from "~~/shared/types/turn";

const { worked } = defineProps<{ worked: WorkedTurn }>();

const tip = computed(() => TurnFigures.workedTip(worked).split("\n").filter(Boolean).join(" · "));
</script>

<template>
  <div class="worked" data-region="turn-worked">
    <Tooltip :label="tip">
      <span class="line" tabindex="0">{{ TurnFigures.workedLine(worked) }}</span>
    </Tooltip>
  </div>
</template>

<style scoped>
.worked {
  @apply w-max max-w-full;
}

.line {
  @apply cursor-default ink-text-meta text-ink-secondary tabular-nums;
}
</style>

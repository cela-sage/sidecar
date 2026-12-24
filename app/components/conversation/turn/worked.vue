<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { WorkedTurn } from "~~/shared/types/board";

const { worked } = defineProps<{ worked: WorkedTurn }>();

const tip = computed(() => TurnFigures.workedTip(worked).split("\n").filter(Boolean).join(" · "));
</script>

<template>
  <Tooltip :label="tip">
    <span class="worked" data-region="turn-worked" tabindex="0">{{ TurnFigures.workedLine(worked) }}</span>
  </Tooltip>
</template>

<style scoped>
.worked {
  @apply w-max max-w-full cursor-default self-center ink-text-small text-ink-tertiary tabular-nums;
}
</style>

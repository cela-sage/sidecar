<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { WorkedTurn } from "~~/shared/types/board";

const { text, worked } = defineProps<{ text?: string; worked: WorkedTurn }>();

const tip = computed(() => TurnFigures.workedTip(worked).split("\n").filter(Boolean).join(" · "));
</script>

<template>
  <div class="worked" data-region="turn-worked">
    <Tooltip :label="tip">
      <span class="line" tabindex="0">{{ TurnFigures.workedLine(worked) }}</span>
    </Tooltip>
    <ConversationBlockCopy v-if="text" class="copy" :text="text" />
  </div>
</template>

<style scoped>
.worked {
  @apply flex w-max max-w-full items-center gap-1;
}

.line {
  @apply cursor-default ink-text-meta text-ink-secondary tabular-nums;
}

.copy {
  @apply -my-1.5 opacity-0 transition-opacity duration-quick ease-out;
}

.worked:hover .copy,
.worked:focus-within .copy {
  @apply opacity-100;
}
</style>

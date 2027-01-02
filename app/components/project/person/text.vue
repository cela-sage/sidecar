<script lang="ts" setup>
import { vHug } from "~/utils/hug";
import type { DraftTexts } from "~/utils/project";

const { isWriting, texts } = defineProps<{ isWriting: boolean; texts?: DraftTexts }>();

const { voices } = $project();
</script>

<template>
  <Transition appear name="line">
    <span v-if="!voices.open" v-hug class="line" data-leaves>
      <ProjectDots v-if="isWriting" />
      <template v-else-if="texts">{{ DraftVoices.lineOf(texts) }}</template>
    </span>
  </Transition>
</template>

<style scoped>
.line {
  @apply absolute bottom-[calc(100%+--spacing(8))] left-1/2 w-max max-w-[calc(var(--lane)---spacing(3.5))] -translate-x-1/2 rounded-bubble bg-surface-raised px-4 py-3 text-left ink-text-heading font-normal text-pretty text-ink transition-colors duration-quick ease-out;
  transform-origin: 50% calc(100% + 60px);
}

.lead[data-narrow="true"] .line {
  @apply max-w-[calc(var(--lane)---spacing(1.5))] px-3 py-2 ink-text-body;
}

.line::before {
  @apply absolute inset-x-0 top-full h-8 content-[""];
}

.line::after {
  @apply absolute -bottom-1 left-1/2 -ml-1.75 size-3.5 rotate-45 rounded-xs bg-inherit content-[""];
}

.line-enter-active {
  @apply transition-[scale,opacity] duration-arrive ease-out;
  transition-delay: calc(var(--n) * 160ms + 300ms);
  @apply motion-reduce:transition-none;
}

.lead[data-coming="true"] .line-enter-active {
  transition-delay: 1300ms;
}

.line-leave-active {
  @apply transition-[scale,opacity] duration-base ease-out motion-reduce:transition-none;
}

.line-enter-from,
.line-leave-to {
  @apply scale-40 opacity-0;
}

.press:hover .line {
  @apply bg-line;
}
</style>

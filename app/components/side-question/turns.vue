<script lang="ts" setup>
import type { AskClaudeTurn } from "~/utils/side-question";

const { file, turns } = defineProps<{
  /** The file's name, where a line named in an answer lights in it. */
  file?: string;
  turns: AskClaudeTurn[];
}>();

const scroller = useTemplateRef<HTMLElement>("scroller");

watch(
  () => [turns.length, turns.at(-1)?.answer, turns.at(-1)?.failure],
  async () => {
    await nextTick();
    if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight;
  },
  { immediate: true },
);
</script>

<template>
  <div ref="scroller" class="turns" data-region="side-question-thread" @wheel.stop>
    <template v-for="turn in turns" :key="turn.id">
      <div class="asked">
        <span class="asker">You asked</span>
        <span class="asked-text">{{ turn.question }}</span>
      </div>
      <MarkdownMessage v-if="turn.answer" class="answer" :line-refs-of="file" :value="turn.answer" />
      <p v-else-if="turn.failure" class="failure">{{ turn.failure }}</p>
      <template v-else>
        <p class="thinking">Reading the file…</p>
        <span v-if="turns.length === 1" class="bones" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </template>
    </template>
  </div>
</template>

<style scoped>
.turns {
  @apply flex h-43 scrollbar-thin flex-col gap-2 overflow-y-auto overscroll-contain;
}

.asked {
  @apply flex flex-none flex-col gap-0.5;
}

.asker {
  @apply ink-text-caption text-ink-secondary;
}

.asked-text {
  @apply ink-text-small whitespace-pre-wrap text-ink-secondary;
}

.answer {
  @apply flex-none ink-text-small text-pretty;
}

.failure {
  @apply m-0 flex-none ink-text-small text-ink-secondary;
}

.thinking {
  @apply m-0 flex-none ink-text-small;
}

.bones {
  @apply flex flex-none flex-col gap-2.25 pt-0.5;
}

.bones span {
  @apply h-2 rounded-full bg-ink/7;
}

.bones span:nth-child(2) {
  @apply w-11/12;
}

.bones span:nth-child(3) {
  @apply w-7/12;
}
</style>

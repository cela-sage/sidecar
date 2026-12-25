<script lang="ts" setup>
import { talkOf } from "~/composables/conversation";
import type { AskClaudeTurn } from "~/utils/side-question";

const { file, thread, turns } = defineProps<{
  /** The file's name, where a line named in an answer lights in it. */
  file?: string;
  thread: string;
  turns: AskClaudeTurn[];
}>();

const scroller = useTemplateRef<HTMLElement>("scroller");

provide(
  ProseKeys.linesOf,
  computed(() => file),
);

const isAsking = computed(() => {
  const last = turns.at(-1);
  return !!last && !last.answer && !last.failure;
});

const talk = talkOf({
  blocks: computed(() => turns.flatMap(SideQuestion.blocksOf)),
  isBusy: isAsking,
  isTyping: isAsking,
  key: computed(() => thread),
  line: ref("Reading the file"),
});

const isAtEnd = (): boolean => Math.abs(scroller.value?.scrollTop ?? 0) < 1;

watch(
  () => turns.length,
  () => scroller.value?.scrollTo({ top: 0 }),
  { flush: "post" },
);
</script>

<template>
  <div ref="scroller" class="turns" data-region="side-question-thread" @wheel.stop>
    <div class="log" aria-live="polite"><ConversationStream :is-at-end="isAtEnd" :talk="talk" /></div>
  </div>
</template>

<style scoped>
/* Reversed for the same reason as the chat: the newest words stay in view as they come. */
.turns {
  @apply @container/conversation flex max-h-85 scrollbar-thin flex-col-reverse overflow-y-auto overscroll-contain [--surface-raised:var(--surface)];
}

.log {
  @apply flex flex-col gap-3.5;
}
</style>

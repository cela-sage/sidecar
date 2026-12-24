<script lang="ts" setup>
import { useResizeObserver } from "@vueuse/core";

const SHELL_PANE_INSET = 30;

const sc = useSidecar();
const shell = $shell();
const prompt = $prompt();
const chief = $chief();
const round = $round();

const key = computed(() => sc.sessionKey.value ?? chief.talk);
const talk = useTalk({ key });
const talker = useTalker(() => key.value);
const { effort, isPicked, isWaiting, mode, model } = useModelPick({ isBusy: talk.isBusy, key, live: talk.live });

const scroller = useTemplateRef<HTMLElement>("scroller");
const column = useTemplateRef<HTMLElement>("column");
const top = useTemplateRef<HTMLElement>("top");
useOlderPages({ live: talk.live, scroller, top });
usePassageMarks(column);

const newsAt = computed(() => (key.value === chief.talk && round.isShown ? round.at : 0));
// It stands over the first turn, so it waits until that turn is read.
const first = computed(() => {
  if (key.value !== chief.talk || talk.live.hasOlder.value) return undefined;
  return talk.live.isReplayed.value || chief.isBegun(key.value) ? chief.firstStatus : undefined;
});
// Words typed under a question go to whoever asked it, until the talk with Chief of Staff goes on.
const asked = computed(() => {
  if (key.value !== chief.talk || round.voice === "chief" || !round.current) return undefined;
  if (round.voice === "auto" && !prompt.isEmpty) return undefined;
  const isLast =
    !talk.pending.value.length &&
    !talk.isTyping.value &&
    talk.blocks.value.every((block) => (ConversationBlocks.atOf(block) ?? 0) <= newsAt.value);
  return isLast && round.canSay(round.current) ? round.current : undefined;
});
const isEmpty = computed(
  () =>
    !first.value &&
    !newsAt.value &&
    !talk.blocks.value.length &&
    !talk.pending.value.length &&
    (chief.isUnsaid(key.value) || talk.live.isReplayed.value),
);
const isAtEnd = (): boolean => Math.abs(scroller.value?.scrollTop ?? 0) < 1;

watch(
  key,
  (now) => {
    if (!chief.isUnsaid(now)) void shell.load(now);
  },
  { immediate: true },
);

// The list grows upward in a reversed scroller, so its end is at 0.
watch(
  () => shell.jumps,
  () => scroller.value?.scrollTo({ top: 0 }),
);

// Whoever writes from further up is brought to where their words land, once they are laid out: a glide keeps its first end.
watch(
  () => talk.pending.value.length,
  (now, before) => {
    if (now > before) scroller.value?.scrollTo({ top: 0, behavior: Motion.isReduced() ? "auto" : "smooth" });
  },
  { flush: "post" },
);

useResizeObserver(column, ([entry]) => {
  if (entry) shell.width = entry.contentRect.width - SHELL_PANE_INSET;
});
</script>

<template>
  <section class="conversation" data-region="conversation" :style="{ '--who': talker.color }">
    <div ref="scroller" class="scroll">
      <div ref="column" class="column">
        <div ref="top" />
        <p v-if="isEmpty" class="empty">Say hi to {{ talker.name }}</p>
        <ChiefWelcome v-if="first" :status="first" />
        <ConversationStream has-times :is-at-end="isAtEnd" :news-at="newsAt" :talk="talk">
          <template #news><ChiefNews :is-heard="!!asked" /></template>
        </ConversationStream>
      </div>
    </div>
    <ConversationPrompt :asked="asked">
      <template #plus="{ attach, isOpen, shelf, show, signs, start }">
        <ConversationPlus
          :mode="mode"
          :open="isOpen"
          :shelf="shelf"
          :signs="signs"
          @files="attach"
          @sign="start"
          @update:open="show"
        />
      </template>
      <template #model="{ isOpen, shelf, show }">
        <ModelPicker
          :open="isOpen"
          :effort="effort"
          :has-history="!!talk.blocks.value.length"
          :is-held="!!prompt.holding[key]"
          :is-loading="!talk.live.isReplayed.value"
          :is-picked="isPicked"
          :is-waiting="isWaiting"
          :model="model"
          :scope="talker.name"
          :shelf="shelf"
          @update:open="show"
        />
      </template>
    </ConversationPrompt>
  </section>
</template>

<style scoped>
.conversation {
  @apply @container/conversation flex h-full min-h-0 flex-col;
}

/* Reversed, so the browser keeps the newest turn in view as the stream grows and leaves a reader scrolled up alone. */
.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-x-clip overflow-y-auto;
}

.column {
  @apply mx-auto box-border flex w-full max-w-220 min-w-0 flex-col gap-3.5 px-5 pt-6 pb-4;
}

.empty {
  @apply m-0 py-6 text-center ink-text-small text-ink-tertiary;
}
</style>

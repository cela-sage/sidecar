<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const {
  block,
  conversation,
  hasAbove = false,
  hasBelow = false,
  isArriving = false,
  results,
} = defineProps<{
  block: Extract<ConversationBlock, { kind: "said" }>;
  conversation: string;
  hasAbove?: boolean;
  hasBelow?: boolean;
  isArriving?: boolean;
  results: Map<string, ConversationTurn>;
}>();

const chrome = useChrome();
const isWhole = ref(false);
const isHowOpen = ref(false);

const bubbles = computed(() => Bubbles.of(block.turn.text));
const last = computed(() => bubbles.value.length - 1);
// The line goes to the agent, so its own answer is "your answer".
const said = computed(() => `your answer at ${When.stamp(block.turn.at)}`);
const cost = computed(() => {
  if (!block.worked) return "";
  const tip = TurnFigures.workedTip(block.worked).split("\n").filter(Boolean).join(" · ");
  return `${TurnFigures.workedLine(block.worked)} · ${tip}`;
});
</script>

<template>
  <div
    class="said"
    data-cmt="answer"
    data-cmt-blocks
    :data-armed="chrome.comment.armed.value"
    :data-arrives="isArriving"
    :data-cmt-label="said"
    :data-cmt-tell="`About ${said}:`"
  >
    <ConversationBubble
      v-for="(bubble, at) in bubbles"
      :key="at"
      class="bubble"
      :has-above="at > 0 || hasAbove"
      :has-below="at < last || hasBelow"
      :is-rich="bubble.isRich || (isHowOpen && at === last)"
      side="theirs"
      :style="{ '--nth': at }"
    >
      <MarkdownMessage
        can-run
        class="words"
        :conversation="conversation"
        :shown="isWhole ? undefined : bubble.shown"
        :turn="block.turn.id"
        :value="bubble.text"
      />
      <ConversationReveal v-if="bubble.shown" v-model:open="isWhole" class="more" :label="isWhole ? 'Less' : 'More'" />
      <template v-if="block.work && at === last">
        <ConversationReveal v-model:open="isHowOpen" class="more" label="How" />
        <ConversationBlockWork
          v-if="isHowOpen"
          class="work"
          :conversation="conversation"
          :is-live="false"
          :results="results"
          :turns="block.work"
        />
      </template>
      <template v-if="at === last" #aside>
        <ConversationBlockCopy :text="block.turn.text" />
        <Tooltip :label="cost" :open="cost ? undefined : false">
          <time class="time" data-region="turn-worked">{{ When.clock(block.turn.at) }}</time>
        </Tooltip>
      </template>
    </ConversationBubble>
  </div>
</template>

<style scoped>
.said {
  @apply flex flex-col gap-0.75;
}

/* A frame swallows the pointer, so while armed it lets it through and its visual is picked whole. */
.said[data-armed="true"] :deep(iframe) {
  @apply pointer-events-none;
}

.bubble .words {
  --prose-gap: --spacing(2.5);
  @apply ink-text-body-lg;
}

/* What an answer carries sits in the bubble edge to edge, a step under it. */
.words :deep(:is(figure, .ink-table, .prose > * > pre)) {
  @apply -mx-2.5 rounded-xl border-0 bg-surface;
}

.words :deep(.ink-table) {
  @apply px-3.5 py-1 ink-text-body;
}

.words :deep(.ink-table__grid :is(td, th)) {
  @apply py-2;
}

.words :deep(.comark-content > :is(figure, .ink-table, pre):last-child) {
  @apply -mb-0.5;
}

.more {
  @apply mt-1 -mb-0.5;
}

.work {
  @apply mt-2;
}

.time {
  @apply px-1 ink-text-caption text-ink-tertiary tabular-nums;
}

.said[data-arrives="true"] .bubble {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
  animation-delay: calc(var(--nth) * var(--duration-instant));
}
</style>

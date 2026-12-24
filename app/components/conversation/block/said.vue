<script lang="ts" setup>
import { ErrorLine, Tooltip } from "@cela/design";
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
const spots = useChatSpots();
const isOpen = ref(false);
// Whoever read it as it was written keeps it whole.
const isWhole = ref(!!block.turn.isWriting);

// The line goes to the agent, so its own answer is "your answer".
const said = computed(() => `your answer at ${When.stamp(block.turn.at)}`);
const tell = computed(() => `About ${said.value}:`);
const words = computed(() => (block.turn.isWriting ? Written.soFar(block.turn.text) : block.turn.text));
const bubbles = computed(() =>
  Bubbles.of(words.value).map((bubble, at) => {
    const spot = ChatSpot.of(block.turn, at);
    return { ...bubble, message: said.value, reactions: spots?.reactionsOf(spot) ?? [], source: tell.value, spot };
  }),
);
const last = computed(() => bubbles.value.length - 1);
const isCut = computed(() => !isWhole.value && bubbles.value.some(({ shown }) => shown));
const foldLabel = computed(() => {
  if (!isCut.value) return "How it went";
  return isOpen.value ? "Less" : "More";
});
const failures = computed(() => bubbles.value.flatMap(({ spot }) => spots?.failureOf(spot) ?? []));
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
    :data-cmt-tell="tell"
  >
    <template v-for="(bubble, at) in bubbles" :key="at">
      <ConversationBubble
        class="bubble"
        :has-above="at > 0 || hasAbove"
        :has-below="at < last || hasBelow"
        :is-marked="spots?.isMarked(bubble.spot)"
        :is-rich="bubble.isRich"
        :reactions="bubble.reactions"
        side="theirs"
        :spot="bubble.spot"
        :style="{ '--nth': at }"
        @react="spots?.react(bubble, $event)"
      >
        <MarkdownMessage
          can-run
          class="words"
          :conversation="conversation"
          :shown="isOpen || isWhole ? undefined : bubble.shown"
          :turn="block.turn.id"
          :value="bubble.text"
        />
        <div v-if="at === last && !block.turn.isWriting && (isCut || block.work)" class="fold" :data-cut="isCut">
          <ConversationReveal v-model:open="isOpen" class="more" :label="foldLabel" />
          <ConversationBlockWork
            v-if="isOpen && block.work"
            class="work"
            :conversation="conversation"
            :is-live="false"
            :results="results"
            :turns="block.work"
          />
        </div>
        <template v-if="!block.turn.isWriting" #aside>
          <ConversationTools
            :can-react="!!spots"
            :can-reply="!!spots"
            :reactions="bubble.reactions"
            @react="spots?.react(bubble, $event)"
            @reply="spots?.reply(bubble)"
          >
            <template v-if="at === last">
              <ConversationBlockCopy :text="block.turn.text" />
              <Tooltip :label="cost" :open="cost ? undefined : false">
                <time class="time" data-region="turn-worked">{{ When.clock(block.turn.at) }}</time>
              </Tooltip>
            </template>
          </ConversationTools>
        </template>
      </ConversationBubble>
      <ConversationNote :spot="bubble.spot" />
    </template>
    <ErrorLine v-for="line in failures" :key="line" :text="line" />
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
  @apply max-w-none px-3.5 py-1 ink-text-body;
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

.fold {
  @apply flex flex-col;
}

/* The rest of a cut answer opens above its button, so the work behind it does too and Less stays last. */
.fold[data-cut="true"] .work {
  @apply order-first;
}

.time {
  @apply px-1 ink-text-caption text-ink-tertiary tabular-nums;
}

@container conversation (max-width: 36rem) {
  .time {
    @apply hidden;
  }
}

.said[data-arrives="true"] .bubble {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
  animation-delay: calc(var(--nth) * var(--duration-instant));
}
</style>

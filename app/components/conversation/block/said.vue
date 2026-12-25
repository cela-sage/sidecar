<script lang="ts" setup>
import { Bubble, ErrorLine, Tooltip } from "@cela/design";

const {
  block,
  conversation,
  hasAbove = false,
  hasBelow = false,
  isArriving = false,
} = defineProps<{
  block: Extract<ConversationBlock, { kind: "said" }>;
  conversation: string;
  hasAbove?: boolean;
  hasBelow?: boolean;
  isArriving?: boolean;
}>();

const chrome = useChrome();
const spots = useChatSpots();
const isOpen = ref(false);

// The line goes to the agent, so its own answer is "your answer".
const said = computed(() => `your answer at ${When.stamp(block.turn.at)}`);
const tell = computed(() => `About ${said.value}:`);
const bubbles = computed(() =>
  Bubbles.ofTurn(block.turn).map((bubble, at) => {
    const spot = ChatSpot.of(block.turn, at);
    return { ...bubble, message: said.value, reactions: spots?.reactionsOf(spot) ?? [], source: tell.value, spot };
  }),
);
const last = computed(() => bubbles.value.length - 1);
const attached = computed(() => block.turn.attached ?? []);
const isCut = computed(() => bubbles.value.some(({ shown }) => shown));
const failures = computed(() => bubbles.value.flatMap(({ spot }) => spots?.failureOf(spot) ?? []));
const cost = computed(() => (block.worked ? TurnFigures.workedWhole(block.worked) : ""));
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
      <Bubble
        class="bubble"
        :above="at > 0 || hasAbove"
        :below="at < last || hasBelow"
        :data-spot="bubble.spot"
        :marked="spots?.isMarked(bubble.spot)"
        :reactions="bubble.reactions"
        side="theirs"
        :style="{ '--nth': at }"
        :wide="bubble.isRich"
        @react="spots?.react(bubble, $event)"
      >
        <ConversationWords
          v-if="bubble.text"
          :conversation="conversation"
          :shown="isOpen ? undefined : bubble.shown"
          :turn="block.turn.id"
          :value="bubble.text"
        />
        <ConversationReveal
          v-if="at === last && isCut"
          v-model:open="isOpen"
          class="more"
          :label="isOpen ? 'Less' : 'More'"
        />
        <template v-if="at === last && attached.length" #attached>
          <ConversationAttached
            class="attached"
            :at="block.turn.at"
            :attached="attached"
            :conversation="conversation"
          />
        </template>
        <template #aside>
          <ConversationBeside :spot="bubble.spot">
            <ConversationTools
              :can-react="!!spots && !!bubble.text"
              :can-reply="!!spots && !!bubble.text"
              :reactions="bubble.reactions"
              @react="spots?.react(bubble, $event)"
              @reply="spots?.reply(bubble)"
            >
              <template v-if="at === last">
                <ConversationBlockCopy v-if="bubble.text" :text="block.turn.text" />
                <Tooltip :label="cost" :open="cost ? undefined : false">
                  <time class="time" data-region="turn-worked">{{ When.clock(block.turn.at) }}</time>
                </Tooltip>
              </template>
            </ConversationTools>
          </ConversationBeside>
        </template>
      </Bubble>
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

.more {
  @apply mt-1 -mb-0.5;
}

.attached :deep(figure) {
  @apply border-0;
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

<script lang="ts" setup>
import { Agent, ErrorLine } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { ChatFrame } from "~/composables/conversation/bubble/frame";
import type { Cast } from "~/utils/channel/cast";

const {
  block,
  cast,
  conversation,
  hasAbove = false,
  hasBelow = false,
  isArriving = false,
} = defineProps<{
  block: SaidBlock;
  cast: Cast;
  conversation: string;
  hasAbove?: boolean;
  hasBelow?: boolean;
  isArriving?: boolean;
}>();
const emit = defineEmits<{ pick: [answer: string] }>();

const comment = $comment();
const inChat = useChatSpots();
const spots = computed(() => (block.isBare ? undefined : inChat));
const color = computed(() => block.by && Agent.hue(Agent.colorOf(agentOf(block.by))));

const said = computed(() => {
  const at = When.stamp(block.turn.at);
  return block.by ? `what ${block.by.name} said at ${at}` : `your answer at ${at}`;
});
const tell = computed(() => `About ${said.value}:`);
const time = computed(() => (block.isBare ? undefined : block.turn.at));
const cost = computed(() => (block.worked ? TurnFigures.workedWhole(block.worked) : ""));

provideMessageParts(() => block.turn.text);

const pageOf = usePageNames();
const pieces = computed(() => Bubbles.ofTurn(block.turn, { pageOf }));
const last = computed(() => pieces.value.findLastIndex(({ isNamed }) => !isNamed));
const attached = computed(() => block.turn.attached ?? []);

interface Part {
  bubble?: Bubble;
  nth: number;
}

const parts = computed((): Part[] => {
  const all = pieces.value.map((bubble, nth): Part => ({ bubble, nth }));
  const under = pieces.value.findLastIndex(({ kind }) => kind !== "card") + 1;
  return attached.value.length ? all.toSpliced(under, 0, { nth: under }) : all;
});

const isAbove = (place: number): boolean => (place ? parts.value[place - 1]?.bubble?.kind !== "card" : hasAbove);
const isEnd = (place: number): boolean => place === parts.value.length - 1;
const isBelow = (place: number): boolean => !isEnd(place) || hasBelow;

const frameOf = ({ text }: Bubble, nth: number): Omit<ChatFrame, "above" | "below"> => {
  const spot = ChatSpot.of(block.turn, nth);
  const isLast = nth === last.value;
  return {
    bubble: {
      arriving: isArriving,
      marked: !!block.isMarked || !!spots.value?.isMarked(spot),
      reactions: spots.value?.reactionsOf(spot) ?? [],
      tip: isLast ? cost.value : "",
      ...filled({ at: time.value }),
    },
    said: { message: said.value, source: tell.value, spot, text },
    tick: block.isUnheard ? "sent" : "read",
    ...(isLast ? { copies: block.turn.text } : {}),
  };
};

const lines = computed(() =>
  parts.value.map(({ bubble, nth }, place) => ({
    above: isAbove(place),
    below: isBelow(place),
    nth,
    piece: bubble && {
      ...bubble,
      frame: { ...frameOf(bubble, nth), above: isAbove(place), below: hasBelow && isEnd(place) },
    },
  })),
);
const failures = computed(() =>
  lines.value.flatMap(({ piece }) => (piece && spots.value?.failureOf(piece.frame.said.spot)) ?? []),
);
const options = computed(() => block.answers?.options ?? []);
const isList = computed(() => QuestionAnswer.isList(options.value));
const isAsked = (place: number): boolean =>
  !!options.value.length && isEnd(place) && parts.value[place]?.bubble?.kind === "words";
const isAskedBelow = computed(() => !!options.value.length && !isAsked(parts.value.length - 1));
</script>

<template>
  <div
    class="said"
    data-cmt-blocks
    :data-armed="comment.isArmed"
    :data-arrives="isArriving"
    :data-cmt="spots && 'answer'"
    :data-cmt-chat="spots?.key"
    :data-cmt-label="said"
    :data-cmt-tell="tell"
    :style="{ '--ink-who': color }"
  >
    <span v-if="block.by && block.isNamed && !hasAbove" class="by" data-slides>
      <ChannelFace is-openable :size="20" :speaker="block.by" />
      {{ block.by.name }}
    </span>
    <template v-for="({ above, below, nth, piece }, place) in lines" :key="place">
      <ConversationAttached
        v-if="!piece"
        :at="time"
        :attached="attached"
        :conversation="conversation"
        :has-above="above"
        :has-below="below"
        :is-arriving="isArriving"
        :message="block.turn.ref ?? block.key"
      />
      <ConversationBubbleCard
        v-else-if="piece.kind === 'card' || piece.kind === 'row'"
        :above="piece.above"
        :cast="cast"
        class="card"
        :data-kind="piece.kind"
        :conversation="conversation"
        :data-spot="piece.frame.said.spot"
        :frame="piece.frame"
        :turn="block.turn.id"
        :value="piece.text"
      />
      <ConversationBubblePiece
        v-else
        v-bind="piece.frame.bubble"
        :above="above"
        :below="below"
        :cast="cast"
        class="bubble"
        :conversation="conversation"
        :data-spot="piece.frame.said.spot"
        :is-full="isAsked(place) && isList"
        :piece="piece"
        :style="{ '--nth': nth }"
        :turn="block.turn.id"
        @react="spots?.react(piece.frame.said, $event)"
      >
        <template v-if="isAsked(place)" #answers>
          <QuestionAnswers
            :by="block.answers?.by"
            class="answers"
            :options="options"
            :question="block.turn.text"
            @pick="emit('pick', $event)"
          />
        </template>
        <template v-if="!block.isBare" #aside>
          <ConversationBubbleBeside
            :copies="piece.frame.copies"
            :reactions="piece.frame.bubble.reactions"
            :said="piece.frame.said"
          />
        </template>
      </ConversationBubblePiece>
    </template>
    <ConversationBubble v-if="isAskedBelow" above :below="hasBelow" class="bubble" :is-full="isList">
      <QuestionAnswers
        :by="block.answers?.by"
        class="answers"
        :options="options"
        :question="block.turn.text"
        @pick="emit('pick', $event)"
      />
    </ConversationBubble>
    <ErrorLine v-if="block.answers?.failure" class="missed" :text="block.answers.failure" />
    <ErrorLine v-for="line in failures" :key="line" data-slides :text="line" />
  </div>
</template>

<style scoped>
.said {
  @apply flex flex-col gap-0.75;
}

.by {
  @apply mb-1 flex items-center gap-2 ink-text-small text-ink-secondary;
}

.card[data-kind="card"]:not(:last-child) {
  @apply mb-2.75;
}

.answers {
  @apply bubble-answers;
}

.missed {
  @apply self-start;
}

/* A frame swallows the pointer, so while armed it lets it through and its visual is picked whole. */
.said[data-armed="true"] :deep(iframe) {
  @apply pointer-events-none;
}

/* A picture named in the words may not be there, so what stands above it ends the message with its own round corner. */
.bubble:has(+ [data-over]:last-child:not(:has(:deep(:is(.media-set, .page-frame))))) {
  @apply rounded-bl-xl;
}

.said[data-arrives="true"] .bubble {
  animation-delay: calc(var(--nth) * var(--duration-instant));
}
</style>

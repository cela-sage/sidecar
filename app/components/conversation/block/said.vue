<script lang="ts" setup>
import { Agent, Bubble, ErrorLine, Tooltip } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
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

// Where several agents hear the line, only a name tells each of them whose words these are.
const said = computed(() => {
  const at = When.stamp(block.turn.at);
  return block.by ? `what ${block.by.name} said at ${at}` : `your answer at ${at}`;
});
const tell = computed(() => `About ${said.value}:`);
const bubbles = computed(() =>
  Bubbles.ofTurn(block.turn).map((bubble, at) => {
    const spot = ChatSpot.of(block.turn, at);
    return {
      ...bubble,
      message: said.value,
      reactions: spots.value?.reactionsOf(spot) ?? [],
      source: tell.value,
      spot,
    };
  }),
);
const last = computed(() => bubbles.value.length - 1);
const attached = computed(() => block.turn.attached ?? []);
const failures = computed(() => bubbles.value.flatMap(({ spot }) => spots.value?.failureOf(spot) ?? []));
const cost = computed(() => (block.worked ? TurnFigures.workedWhole(block.worked) : ""));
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
    <template v-for="(bubble, at) in bubbles" :key="at">
      <Bubble
        class="bubble"
        :above="at > 0 || hasAbove"
        :arriving="isArriving"
        :below="at < last || hasBelow"
        :data-spot="bubble.spot"
        :marked="block.isMarked || spots?.isMarked(bubble.spot)"
        :reactions="bubble.reactions"
        side="theirs"
        :style="{ '--nth': at }"
        :wide="bubble.isRich"
        @react="spots?.react(bubble, $event)"
      >
        <ConversationWords
          v-if="bubble.text"
          :cast="cast"
          :conversation="conversation"
          :turn="block.turn.id"
          :value="bubble.text"
        />
        <template v-if="at === last && block.answers">
          <QuestionAnswers
            class="answers"
            :options="block.answers.options"
            :question="bubble.text"
            @pick="emit('pick', $event)"
          />
          <ErrorLine v-if="block.answers.failure" class="missed" :text="block.answers.failure" />
        </template>
        <template v-if="at === last && attached.length" #attached>
          <ConversationAttached
            class="attached"
            :at="block.turn.at"
            :attached="attached"
            :conversation="conversation"
            :message="block.turn.ref ?? block.key"
          />
        </template>
        <template v-if="!block.isBare" #aside>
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
        </template>
      </Bubble>
    </template>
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

.answers {
  @apply mb-1.5;
}

.missed {
  @apply mt-2;
}

/* A frame swallows the pointer, so while armed it lets it through and its visual is picked whole. */
.said[data-armed="true"] :deep(iframe) {
  @apply pointer-events-none;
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
  animation-delay: calc(var(--nth) * var(--duration-instant));
}
</style>

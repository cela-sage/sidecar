<script lang="ts" setup>
import { Agent, ErrorLine } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { ChatBubble } from "~/composables/conversation";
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
defineSlots<{ now?: () => unknown }>();

const LOOKS = new Set<BubblePart["kind"]>(["media", "page"]);

const comment = $comment();
const inChat = useChatSpots();
const after = useTemplateRef<HTMLElement>("after");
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
provideAfterBubble({ place: after, tick: computed(() => (block.isUnheard ? "sent" : "read")) });

const pageOf = usePageNames();
const parts = computed(() => Bubbles.partsOf(block.turn.text, { pageOf }));
const attached = computed(() => block.turn.attached ?? []);
const under = computed(() => parts.value.findLastIndex(({ kind }) => kind !== "card") + 1);
const groups = computed(() => [parts.value.slice(0, under.value), parts.value.slice(under.value)]);

const options = computed(() => block.answers?.options ?? []);
const isWide = computed(() => parts.value.some(({ isRich }) => isRich) || Brought.isWide(attached.value));
const isLooked = computed(() => parts.value.some(({ kind }) => LOOKS.has(kind)) || Brought.hasLook(attached.value));

const bubble = computed((): ChatBubble => {
  const { turn } = block;
  return { message: said.value, source: tell.value, spot: ChatSpot.of(turn), text: Bubbles.saidIn(turn) };
});
const reactions = computed(() => spots.value?.reactionsOf(bubble.value.spot) ?? []);
const failure = computed(() => spots.value?.failureOf(bubble.value.spot));
</script>

<template>
  <div
    class="said"
    data-cmt-blocks
    :data-armed="comment.isArmed"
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
    <ConversationBubble
      :above="hasAbove"
      :arriving="isArriving"
      :at="$slots.now ? undefined : time"
      :below="hasBelow"
      class="bubble"
      :data-looked="isLooked && !isWide"
      :data-spot="bubble.spot"
      :marked="block.isMarked || spots?.isMarked(bubble.spot)"
      :reactions="reactions"
      :tip="cost"
      :wide="isWide"
      @react="spots?.react(bubble, $event)"
    >
      <div class="parts">
        <template v-for="(group, nth) in groups" :key="nth">
          <ConversationAttached
            v-if="nth && attached.length"
            :at="block.turn.at"
            :attached="attached"
            :conversation="conversation"
            :message="block.turn.ref ?? block.key"
          />
          <template v-for="(part, place) in group" :key="place">
            <MarkdownMessage
              v-if="part.kind === 'card' || part.kind === 'row'"
              :above="part.above"
              :cast="cast"
              class="card"
              :conversation="conversation"
              :turn="block.turn.id"
              :value="part.text"
            />
            <ConversationBubblePiece
              v-else
              :cast="cast"
              :conversation="conversation"
              :piece="part"
              :turn="block.turn.id"
            />
          </template>
        </template>
        <QuestionAnswers
          v-if="options.length"
          :by="block.answers?.by"
          class="answers"
          :options="options"
          :question="block.turn.text"
          @pick="emit('pick', $event)"
        />
        <slot name="now" />
      </div>
      <template v-if="!block.isBare" #aside>
        <ConversationBubbleBeside :copies="block.turn.text" :reactions="reactions" :said="bubble" />
      </template>
    </ConversationBubble>
    <div ref="after" class="after" />
    <ErrorLine v-if="block.answers?.failure" class="missed" :text="block.answers.failure" />
    <ErrorLine v-if="failure" data-slides :text="failure" />
  </div>
</template>

<style scoped>
.said {
  @apply flex flex-col gap-0.75;
}

.by {
  @apply mb-1 flex items-center gap-2 ink-text-small text-ink-secondary;
}

.bubble[data-looked="true"] {
  @apply looked;
}

.bubble:has(:deep([data-list="true"])) {
  @apply w-full;
}

.bubble:has(:deep([data-region="doing"])) {
  @apply max-w-[min(--spacing(170),100%-var(--ink-beside))];
}

.parts {
  @apply bubble-parts;
}

.card :deep(.raw) {
  @apply hidden;
}

.answers {
  @apply bubble-answers;
}

.parts > .answers {
  @apply mt-0;
}

.after {
  @apply flex flex-col gap-0.75;
}

.after:empty {
  @apply hidden;
}

.missed {
  @apply self-start;
}

/* A frame swallows the pointer, so while armed it lets it through and its visual is picked whole. */
.said[data-armed="true"] :deep(iframe) {
  @apply pointer-events-none;
}
</style>

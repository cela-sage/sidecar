<script lang="ts" setup>
import type { Talk } from "~/composables/conversation/talk";

const {
  hasTimes = false,
  isAtEnd = () => true,
  newsAt = 0,
  talk,
} = defineProps<{ hasTimes?: boolean; isAtEnd?: () => boolean; newsAt?: number; talk: Talk }>();

const sc = useSidecar();
provideChatSpots(talk);
const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sc.sessions.value));
const blocks = computed(() => talk.blocks.value);
const times = computed(() => (hasTimes ? ConversationBlocks.timesOf(blocks.value) : new Map<string, number>()));

const timeOf = (block: ConversationBlock): string => {
  const at = times.value.get(block.key);
  return at ? When.stamp(at) : "";
};

// News stays where it was said, so what is said after it goes under it.
const newsPlace = computed(() => {
  if (!newsAt) return -1;
  const place = blocks.value.findIndex((block) => (ConversationBlocks.atOf(block) ?? 0) > newsAt);
  return place < 0 ? blocks.value.length : place;
});

// Messages one after another by the same hand read as one stack.
const follows = (place: number): boolean => {
  const block = blocks.value[place];
  return !!block && blocks.value[place - 1]?.kind === block.kind && !times.value.has(block.key);
};

const youIds = computed(() =>
  blocks.value.flatMap((block) => (block.kind === "you" && block.turn.id ? [block.turn.id] : [])),
);

const { isArriving } = useArrivals({
  blocks,
  isAtEnd,
  isLoaded: () => talk.live.stream.value.length > 0,
  key: talk.key,
});

provide(
  ProseKeys.shellEnds,
  computed(() => ConversationBlocks.endsOf(blocks.value)),
);
</script>

<template>
  <template v-for="(block, place) in blocks" :key="block.key">
    <slot v-if="place === newsPlace" name="news" />
    <time v-if="timeOf(block)" class="stamp">{{ timeOf(block) }}</time>
    <ConversationBlock
      :block="block"
      :cast="cast"
      :conversation="talk.key.value"
      :data-follows="follows(place)"
      :has-above="follows(place)"
      :has-below="follows(place + 1)"
      :ids="youIds"
      :is-arriving="(block.kind === 'said' || block.kind === 'you') && isArriving(block.turn)"
      :is-busy="talk.isBusy.value"
      :is-last="place === blocks.length - 1"
      :results="talk.live.results.value"
    />
  </template>
  <slot v-if="newsPlace === blocks.length" name="news" />
  <ConversationYouPending :sent="talk.pending.value" />
  <ConversationNow
    v-if="talk.isTyping.value"
    :agent="talk.agent.value"
    :conversation="talk.key.value"
    :is-thought="talk.isThought.value"
    :line="talk.line.value"
    :results="talk.live.results.value"
    :tip="talk.tip.value"
    :turns="talk.doing.value"
  />
</template>

<style scoped>
[data-follows="true"] {
  @apply -mt-2.75;
}

.stamp {
  @apply self-center pt-1 ink-text-small text-ink-tertiary tabular-nums;
}
</style>

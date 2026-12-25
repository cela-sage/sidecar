<script lang="ts" setup>
import type { Talk } from "~/composables/conversation/talk";

const {
  hasTimes = false,
  isAtEnd = () => true,
  talk,
} = defineProps<{ hasTimes?: boolean; isAtEnd?: () => boolean; talk: Talk }>();

const sidecar = $sidecar();
provideChatSpots(talk);
const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sidecar.sessions));
const blocks = computed(() => talk.blocks.value);
const times = computed(() => (hasTimes ? ConversationBlocks.timesOf(blocks.value) : new Map<string, number>()));

const timeOf = (block: ConversationBlock): string => {
  const at = times.value.get(block.key);
  return at ? When.stamp(at) : "";
};

const lastWorked = computed(() => blocks.value.findLastIndex(({ kind }) => kind === "worked"));

// A little one's card is Chief of Staff's to send, as its messages are.
const handOf = (block?: ConversationBlock): string | undefined => (block?.kind === "helper" ? "said" : block?.kind);

// Messages one after another by the same hand read as one stack.
const follows = (place: number): boolean => {
  const block = blocks.value[place];
  return !!block && handOf(blocks.value[place - 1]) === handOf(block) && !times.value.has(block.key);
};

const youIds = computed(() =>
  blocks.value.flatMap((block) => (block.kind === "you" && block.turn.id ? [block.turn.id] : [])),
);

// A line opened while its turn runs stays open once the turn is over.
const opened = ref(new Set<string>());
const setOpen = (isOpen: boolean, key?: string): void => {
  if (!key) return;
  if (isOpen) opened.value.add(key);
  else opened.value.delete(key);
};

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
    <time v-if="timeOf(block)" class="stamp">{{ timeOf(block) }}</time>
    <ConversationTurnWorked
      v-if="block.kind === 'worked'"
      :conversation="talk.key.value"
      :is-counting="talk.isCounting.value && place === lastWorked"
      :open="opened.has(block.key)"
      :results="talk.live.results.value"
      :work="block.work"
      :worked="block.worked"
      @update:open="setOpen($event, block.key)"
    />
    <ConversationBlock
      v-else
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
  <ConversationYouPending :sent="talk.pending.value" />
  <ConversationNow
    v-if="talk.isTyping.value"
    :agent="talk.agent.value"
    :conversation="talk.key.value"
    :line="talk.line.value"
    :open="opened.has(talk.doing.value.key ?? '')"
    :results="talk.live.results.value"
    :tip="talk.tip.value"
    :turns="talk.doing.value.turns"
    @update:open="setOpen($event, talk.doing.value.key)"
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

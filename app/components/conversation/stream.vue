<script lang="ts" setup>
import type { Talk } from "~/composables/conversation/talk";

const {
  hasTimes = false,
  isAtEnd = () => true,
  talk,
} = defineProps<{ hasTimes?: boolean; isAtEnd?: () => boolean; talk: Talk }>();
const emit = defineEmits<{ pick: [block: string, answer: string] }>();

const sidecar = $sidecar();
if (talk.hears) provideChatSpots(talk);
const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sidecar.sessions));
const blocks = computed(() => talk.blocks.value);
const times = computed(() => (hasTimes ? ConversationBlocks.timesOf(blocks.value) : new Map<string, number>()));

const timeOf = (block: ConversationBlock): string => {
  const at = times.value.get(block.key);
  return at ? When.stamp(at) : "";
};

const lastWorked = computed(() => blocks.value.findLastIndex(({ kind }) => kind === "worked"));
// What a turn worked stands under its last words, so it is never what the chat ends on.
const ending = computed(() => blocks.value.findLastIndex(({ kind }) => kind !== "worked"));

// A little one's card is the Project Lead's to send, as its messages are, and whoever else speaks here is a hand of their own.
const handOf = (block?: ConversationBlock): string | undefined => {
  if (block?.kind === "helper") return "said";
  return block?.kind === "said" && block.by ? `said by ${block.by.key || block.by.name}` : block?.kind;
};

const conversationOf = (block: ConversationBlock): string =>
  (block.kind === "said" && block.by?.key) || talk.conversation.value;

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

const { grownOf, hasLine, isArriving, isLineArriving, isLive, isSending } = useArrivals({ isAtEnd, talk });

const isNew = (block: ConversationBlock): boolean =>
  (block.kind === "said" || block.kind === "you") && isArriving(block.turn);

// It gives up its room at once and leaves from where it stood, while the chat slides down past it.
const stepOut = (el: Element): void => {
  if (!(el instanceof HTMLElement) || !el.parentElement) return;
  const gap = Number.parseFloat(getComputedStyle(el.parentElement).rowGap) || 0;
  el.style.marginTop = `${-(el.offsetHeight + gap)}px`;
};
</script>

<template>
  <template v-for="(block, place) in blocks" :key="block.key">
    <time v-if="timeOf(block)" class="stamp" :class="{ 'settle-late': isNew(block) }">{{ timeOf(block) }}</time>
    <ConversationTurnWorked
      v-if="block.kind === 'worked'"
      :conversation="talk.conversation.value"
      :is-counting="talk.isCounting.value && place === lastWorked"
      :open="opened.has(block.key)"
      :results="talk.results.value"
      :work="block.work"
      :worked="block.worked"
      @update:open="setOpen($event, block.key)"
    />
    <ConversationBlock
      v-else
      :block="block"
      :cast="cast"
      :conversation="conversationOf(block)"
      :data-follows="follows(place)"
      :has-above="follows(place)"
      :has-below="follows(place + 1)"
      :ids="youIds"
      :is-arriving="isNew(block)"
      :is-busy="talk.isBusy.value"
      :is-last="place === ending"
      :results="talk.results.value"
      :style="block.kind === 'you' && { '--grown': grownOf(block.turn) }"
      @pick="emit('pick', block.key, $event)"
    />
  </template>
  <ConversationYouPending :is-arriving="isSending" :sent="talk.pending.value" />
  <Transition :css="isLive" name="line" @before-leave="stepOut">
    <ConversationNow
      v-if="hasLine"
      :agent="talk.agent.value"
      :can-open="talk.canOpen.value"
      :is-arriving="isLineArriving"
      :is-live="!talk.isResting.value"
      :line="talk.line.value"
      :open="opened.has(talk.doing.value.key ?? '')"
      :tip="talk.tip.value"
      @update:open="setOpen($event, talk.doing.value.key)"
    >
      <slot name="doing">
        <ConversationBlockWork
          :conversation="talk.conversation.value"
          is-live
          :results="talk.results.value"
          :turns="talk.doing.value.turns"
        />
      </slot>
    </ConversationNow>
  </Transition>
</template>

<style scoped>
[data-follows="true"] {
  @apply -mt-2.75;
}

.stamp {
  @apply self-center pt-1 ink-text-small text-ink-tertiary tabular-nums;
}

.line-leave-active {
  @apply origin-bottom-left transition-[opacity,scale] duration-base ease-out motion-reduce:transition-none;
}

.line-leave-to {
  @apply scale-40 opacity-0;
}
</style>

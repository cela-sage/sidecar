<script lang="ts" setup>
import type { Talk } from "~/composables/conversation/talk";

const {
  hasDays = false,
  isAtEnd = () => true,
  talk,
} = defineProps<{ hasDays?: boolean; isAtEnd?: () => boolean; talk: Talk }>();
const emit = defineEmits<{ pick: [block: string, answer: string] }>();

const press = $press();
const sidecar = $sidecar();
if (talk.hears) provideChatSpots(talk);
const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sidecar.sessions));
const blocks = computed(() => talk.blocks.value);
const days = computed(() => (hasDays ? ConversationBlocks.daysOf(blocks.value) : new Map<string, string>()));

const lastWorked = computed(() => blocks.value.findLastIndex(({ kind }) => kind === "worked"));
const ending = computed(() => blocks.value.findLastIndex(({ kind }) => kind !== "worked"));

const handOf = (block?: ConversationBlock): string | undefined => {
  if (block?.kind === "helper") return "said";
  if (block?.kind === "pictures" || block?.kind === "shell") return "you";
  return block?.kind === "said" && block.by ? `said by ${block.by.key || block.by.name}` : block?.kind;
};

const conversationOf = (block: ConversationBlock): string =>
  (block.kind === "said" && block.by?.key) || talk.conversation.value;

const lastHandOf = (block?: ConversationBlock): string | undefined => {
  const card = block?.kind === "said" ? Bubbles.endCardOf(block.turn) : undefined;
  if (block?.kind !== "said" || typeof card !== "number") return handOf(block);
  const outcome = press.of({ card, conversation: conversationOf(block), turn: block.turn.id ?? "" }).card;
  if (typeof outcome?.did === "number") return handOf(block);
  return PressWorlds.isAnswered(outcome) ? "you" : undefined;
};

const follows = (place: number): boolean => {
  const block = blocks.value[place];
  return !!block && !days.value.has(block.key) && lastHandOf(blocks.value[place - 1]) === handOf(block);
};

const youIds = computed(() =>
  blocks.value.flatMap((block) => (block.kind === "you" && block.turn.id ? [block.turn.id] : [])),
);

const opened = ref(new Set<string>());
const setOpen = (isOpen: boolean, key?: string): void => {
  if (!key) return;
  if (isOpen) opened.value.add(key);
  else opened.value.delete(key);
};

const { grownOf, hasLine, isArriving, isLineArriving, isLive, isSending } = useArrivals({ isAtEnd, talk });

const isNew = (block: ConversationBlock): boolean =>
  (block.kind === "said" || block.kind === "you") && isArriving(block.turn);

const stepOut = (el: Element): void => {
  if (!(el instanceof HTMLElement) || !el.parentElement) return;
  const gap = Number.parseFloat(getComputedStyle(el.parentElement).rowGap) || 0;
  el.style.marginTop = `${-(el.offsetHeight + gap)}px`;
};
</script>

<template>
  <template v-for="(block, place) in blocks" :key="block.key">
    <span v-if="days.has(block.key)" class="day" :class="{ 'settle-late': isNew(block) }">
      {{ days.get(block.key) }}
    </span>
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
  <ConversationYouPending
    :cast="cast"
    :conversation="talk.conversation.value"
    :is-arriving="isSending"
    :sent="talk.pending.value"
  />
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

.day {
  @apply self-center pt-1 ink-text-caption text-ink-tertiary;
}

.line-leave-active {
  @apply origin-bottom-left transition-[opacity,scale] duration-base ease-out motion-reduce:transition-none;
}

.line-leave-to {
  @apply scale-40 opacity-0;
}
</style>

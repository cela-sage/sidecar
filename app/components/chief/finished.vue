<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { MentionCard } from "~/utils/notice/cards";

const SHOWN = 4;

const { cards } = defineProps<{ cards: MentionCard[]; hasAbove: boolean }>();

const needs = $needs();
const left = computed(() => cards.length - SHOWN);

// It only says so, so having been on screen is having been read.
let last = cards;
watch(
  () => cards,
  (now) => (last = now),
);
onBeforeUnmount(() => void needs.seen(last));
</script>

<template>
  <ConversationBubble :has-above="hasAbove" side="theirs">
    <span class="line">
      <button
        v-for="card in cards.slice(0, SHOWN)"
        :key="card.id"
        class="who plain-button focusable"
        type="button"
        @click="needs.open(card)"
      >
        <AgentAvatar v-if="card.speaker" :size="16" v-bind="agentOf(card.speaker)" />{{ card.name }}
      </button>
      <template v-if="left > 0">and {{ left }} more</template>
      got it done
    </span>
  </ConversationBubble>
</template>

<style scoped>
.line {
  @apply flex flex-wrap items-center gap-1.5;
}

.who {
  @apply inline-flex h-7 items-center gap-1.5 rounded-full border-0 bg-surface pr-2.5 pl-1.5 ink-text-body text-ink transition-colors duration-quick ease-out hover:bg-line;
}
</style>

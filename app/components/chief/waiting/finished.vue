<script lang="ts" setup>
import { AgentAvatar, IconButton } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { MentionCard } from "~/utils/notice/card/kind";

const SHOWN = 4;

const { cards } = defineProps<{ cards: MentionCard[] }>();

const { needs } = $notice();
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
  <p class="line">
    <button
      v-for="card in cards.slice(0, SHOWN)"
      :key="card.id"
      class="who plain-button focusable"
      type="button"
      @click="needs.open(card)"
    >
      <AgentAvatar v-if="card.speaker" :size="16" v-bind="agentOf(card.speaker)" />
      {{ card.name }}
    </button>
    <template v-if="left > 0">and {{ left }} more</template>
    got it done
    <IconButton class="close" icon="x" label="Got it" size="sm" @click="needs.seen(cards)" />
  </p>
</template>

<style scoped>
.line {
  @apply m-0 box-border flex min-h-11 flex-none flex-wrap items-center gap-1.5 px-3 py-1 ink-text-small text-ink-secondary;
}

.who {
  @apply inline-flex h-7 items-center gap-1.5 rounded-full border-0 bg-surface pr-2.5 pl-1.5 ink-text-small text-ink transition-colors duration-quick ease-out hover:bg-line;
}

.close {
  @apply ml-auto;
}
</style>

<script lang="ts" setup>
const {
  block,
  hasAbove = false,
  hasBelow = false,
  ids,
  isArriving = false,
} = defineProps<{
  block: Extract<ConversationBlock, { kind: "you" }>;
  hasAbove?: boolean;
  hasBelow?: boolean;
  ids: string[];
  isArriving?: boolean;
}>();

const said = computed(() => `my message at ${When.stamp(block.turn.at)}`);
</script>

<template>
  <div class="you" :data-arrives="isArriving">
    <ConversationYouPicked v-for="(element, at) in block.turn.picked" :key="at" :element="element" />
    <ConversationYouSent
      class="sent"
      data-cmt="message"
      data-cmt-blocks
      :data-cmt-label="said"
      :data-cmt-tell="`About ${said}:`"
      :has-above="hasAbove"
      :has-below="hasBelow"
      :images="block.images"
      :is-read="!block.turn.queued"
      :text="block.text"
    >
      <template #aside>
        <time class="time">{{ When.clock(block.turn.at) }}</time>
        <ConversationYouRewind :ids="ids" :images="block.images" :text="block.text" :turn="block.turn" />
        <ConversationBlockCopy :text="block.text" />
      </template>
    </ConversationYouSent>
  </div>
</template>

<style scoped>
.you {
  @apply flex flex-col items-end gap-1.25;
}

.time {
  @apply px-1 ink-text-caption text-ink-tertiary tabular-nums;
}

.you[data-arrives="true"] .sent {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}
</style>

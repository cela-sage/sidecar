<script lang="ts" setup>
const {
  hasAbove = false,
  isFull = false,
  isLast = false,
} = defineProps<{ hasAbove?: boolean; isFull?: boolean; isLast?: boolean }>();

const frame = useChatFrame();
const spots = useChatSpots();
</script>

<template>
  <ConversationBubble
    v-if="frame"
    v-bind="frame.bubble"
    :above="hasAbove || frame.above"
    :below="isLast && frame.below"
    :data-spot="frame.said.spot"
    :is-full="isFull"
    @react="spots?.react(frame.said, $event)"
  >
    <slot />
    <template v-if="frame.bubble.at" #aside>
      <ConversationBubbleBeside :copies="frame.copies" :reactions="frame.bubble.reactions" :said="frame.said" />
    </template>
  </ConversationBubble>
  <div v-else class="plain"><slot /></div>
</template>

<style scoped>
.plain {
  @apply ink-text-body-lg;
}
</style>

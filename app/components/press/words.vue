<script lang="ts" setup>
const { hasMore = false } = defineProps<{ hasMore?: boolean }>();

const frame = useChatFrame();
const spots = useChatSpots();
</script>

<template>
  <ConversationBubble
    v-if="frame"
    v-bind="frame.bubble"
    :above="frame.above"
    :below="hasMore"
    :data-spot="frame.said.spot"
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

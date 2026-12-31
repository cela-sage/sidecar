<script lang="ts" setup>
const { isOver = false, isWide = false } = defineProps<{ isOver?: boolean; isWide?: boolean }>();
</script>

<template>
  <ConversationBubble class="whole" :data-over="isOver" :data-spread="isWide" :is-over="isOver">
    <slot />
    <template v-if="$slots.aside" #aside><slot name="aside" /></template>
  </ConversationBubble>
</template>

<style scoped>
.whole {
  @apply p-2;
}

.whole[data-spread="true"] {
  @apply w-110;
}

.whole[data-over="false"] {
  @apply pb-6;
}

.whole[data-over="true"]:not(:has(.gone:last-child)) :deep(.stamp) {
  @apply right-4 bottom-4;
}

.whole:not(:has(:is(.media-set, .page-frame))) {
  @apply hidden;
}

.whole :deep(:is(.media-set, .pictures)) {
  @apply gap-2;
}

.whole[data-spread="true"] :deep(:is(.photo, .image, .media)) {
  @apply w-full;
}

.whole[data-spread="false"] :deep(.media-set) {
  @apply max-w-110;
}

.whole :deep(:is(.media, .sounds)) {
  @apply border-0 bg-transparent;
}

.whole :deep(.view) {
  @apply rounded-lg;
}

.whole :deep(.page-frame) {
  @apply m-0;
}

.whole :deep(.gone) {
  @apply px-2;
}

.whole[data-over="true"] :deep(.gone:last-child) {
  @apply pr-22;
}
</style>

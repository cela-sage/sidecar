<script lang="ts" setup>
const { isWide = false } = defineProps<{ isWide?: boolean }>();
</script>

<template>
  <ConversationBubble class="whole" :data-spread="isWide"><slot /></ConversationBubble>
</template>

<style scoped>
.whole {
  @apply p-2;
}

.whole[data-empty="true"] {
  @apply hidden;
}

.whole[data-inside="true"] {
  @apply -mx-2 max-w-[calc(100%+--spacing(4))] pb-(--stamp-line,0px);
}

.whole[data-spread="true"] {
  @apply w-110;
}

.whole[data-inside="true"][data-spread="true"] {
  @apply w-114;
}

.whole :deep(:is(.media-set, .pictures)) {
  @apply gap-2;
}

.whole[data-spread="true"] :deep(:is(.photo, .image, .media)) {
  @apply w-full;
}

.whole[data-spread="false"] :deep(.media-set) {
  @apply max-w-114;
}

.whole[data-spread="false"] :deep(.image) {
  @apply max-h-120;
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
</style>

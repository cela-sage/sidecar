<script lang="ts" setup>
const {
  isWhole = false,
  open,
  to,
} = defineProps<{
  isWhole?: boolean;
  open: boolean;
  to?: HTMLElement;
}>();
</script>

<template>
  <Teleport defer :disabled="!to" :to="to ?? 'body'">
    <Transition name="rise">
      <div v-if="open" class="shelf" :data-floats="!to" :data-whole="isWhole"><slot /></div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.shelf {
  @apply max-h-[min(--spacing(160),65dvh)] scrollbar-thin overflow-y-auto;
  mask-image: linear-gradient(to bottom, black calc(100% - var(--shelf-more)), transparent);
  animation: shelf-more linear both;
  animation-timeline: scroll(self);
}

.shelf :deep(.ink-menu__item:focus-visible) {
  @apply outline-none;
}

.shelf[data-whole="true"] {
  @apply max-h-none overflow-visible;
  mask-image: none;
}

.shelf[data-floats="true"] {
  @apply absolute right-0 bottom-full left-0 z-3 mb-2 max-h-none overflow-visible;
  mask-image: none;
}

.shelf.rise-enter-active,
.shelf.rise-leave-active {
  @apply overflow-hidden transition-[height,opacity] duration-quick ease-out;
  interpolate-size: allow-keywords;
}

.rise-enter-from,
.rise-leave-to {
  @apply h-0 opacity-0;
}

@property --shelf-more {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

@keyframes shelf-more {
  from {
    --shelf-more: --spacing(12);
  }
}
</style>

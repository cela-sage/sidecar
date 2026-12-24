<script lang="ts" setup>
const {
  isWhole = false,
  open,
  to,
} = defineProps<{
  isWhole?: boolean;
  open: boolean;
  /** The place kept for it inside a prompt. With none it floats over what it is written in. */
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
/* A list taller than the window has room for fades where it is cut, so it reads as longer than it looks. */
.shelf {
  @apply max-h-[min(--spacing(160),65dvh)] scrollbar-thin overflow-y-auto;
  mask-image: linear-gradient(to bottom, black calc(100% - var(--shelf-more)), transparent);
  animation: shelf-more linear both;
  animation-timeline: scroll(self);
}

/* The raised row says which one Enter takes, as it does in the list for what is typed. */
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

/* The prompt grows to hold the list rather than jumping to its height. */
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

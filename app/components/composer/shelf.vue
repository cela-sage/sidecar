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
.shelf {
  @apply max-h-[min(--spacing(120),60dvh)] overflow-y-auto;
}

.shelf[data-whole="true"] {
  @apply max-h-none overflow-visible;
}

.shelf[data-floats="true"] {
  @apply absolute right-0 bottom-full left-0 z-3 mb-2 max-h-none overflow-visible;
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
</style>

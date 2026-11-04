<script lang="ts" setup>
import { ChevronDown } from "@lucide/vue";

const { label } = defineProps<{ label: string }>();
defineEmits<{ hide: [] }>();
</script>

<template>
  <button
    class="fold-handle plain-button focusable"
    type="button"
    :aria-label="label"
    :data-tip="label"
    data-tip-align="start"
    data-tip-side="top"
    @click="$emit('hide')"
  >
    <UiIcon :icon="ChevronDown" size="xs" />
  </button>
</template>

<style scoped>
.fold-handle {
  @apply absolute -left-6 z-10 flex size-5.5 items-center justify-center rounded-md border border-border-strong bg-raised p-0 text-fg opacity-0 shadow-sm transition-opacity duration-(--duration-press) ease-out;
  top: var(--fold-top, --spacing(0.5));
}

/* The pointer crosses the gap between the handle and the block on its way, and must stay over the block. */
.fold-handle::before {
  @apply absolute inset-y-0 -right-1 w-1 content-[''];
}

.fold-handle:focus-visible {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .fold-handle {
    @apply transition-none;
  }
}
</style>

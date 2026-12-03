<script lang="ts" setup>
import { ChevronRight } from "@lucide/vue";

const {
  depth,
  fold,
  label,
  opens = false,
} = defineProps<{ depth: number; fold: string; label: string; opens?: boolean }>();

const folds = useOrgFolds();
const isOpen = computed(() => folds.isOpen(fold, opens));
</script>

<template>
  <button
    class="fold plain-button focusable"
    type="button"
    :aria-expanded="isOpen"
    :data-depth="depth"
    @click="folds.toggle(fold, isOpen)"
  >
    <span class="lead"><UiIcon :icon="ChevronRight" size="xs" /></span>
    <span class="ink-text-caption">{{ label }}</span>
  </button>
</template>

<style scoped>
.fold {
  @apply box-border flex h-6 flex-none items-center gap-2 rounded-md border-0 bg-transparent px-2 text-left text-ink-secondary transition-colors duration-instant ease-out;
}

.fold[data-depth="1"] {
  @apply pl-6;
}

.fold[data-depth="2"] {
  @apply pl-10;
}

.fold[data-depth="3"] {
  @apply pl-14;
}

.lead {
  @apply grid size-4 flex-none place-items-center;
}

.fold[aria-expanded="true"] .lead :deep(svg) {
  @apply rotate-90;
}

@media (hover: hover) and (pointer: fine) {
  .fold:hover {
    @apply bg-surface-raised;
  }
}
</style>

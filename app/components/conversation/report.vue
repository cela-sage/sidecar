<script lang="ts" setup>
import { Bot, ChevronRight } from "@lucide/vue";

const { label, report } = defineProps<{ label: string; report: string }>();

const isOpen = ref(false);
const lead = computed(() => report.split("\n")[0]?.trim() ?? "");
</script>

<template>
  <section class="report" :data-open="isOpen">
    <button class="toggle plain-button focusable" type="button" :aria-expanded="isOpen" @click="isOpen = !isOpen">
      <UiIcon class="chevron" :icon="ChevronRight" size="xs" />
      <UiIcon class="icon" :icon="Bot" size="xs" />
      <span class="label">{{ label }}</span>
      <span class="lead">{{ lead }}</span>
    </button>
    <Prose v-if="isOpen" class="body" :value="report" />
  </section>
</template>

<style scoped>
.report {
  @apply flex min-w-0 flex-col overflow-hidden rounded-lg border border-line;
}

.toggle {
  @apply flex h-9 min-w-0 items-center gap-2 border-0 bg-transparent pr-2 pl-2.5 text-left text-ink transition-colors duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .toggle:hover {
    @apply bg-surface-raised;
  }
}

.chevron {
  @apply flex-none text-ink-tertiary transition-transform duration-quick ease-out;
}

.report[data-open="true"] .chevron {
  @apply rotate-90;
}

.icon {
  @apply flex-none text-ink-secondary;
}

.label {
  @apply flex-none ink-text-caption font-medium;
}

.lead {
  @apply min-w-0 flex-1 truncate ink-text-meta text-ink-secondary;
}

.body {
  @apply max-h-80 overflow-auto border-t border-t-border bg-surface-raised px-3.5 py-2.5 ink-text-small;
}

@media (prefers-reduced-motion: reduce) {
  .chevron {
    @apply transition-none;
  }
}
</style>

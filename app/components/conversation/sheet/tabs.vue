<script lang="ts" setup generic="Id extends string">
export interface SheetTab<T extends string> {
  id: T;
  label: string;
  count: number;
}

const { label, tabs } = defineProps<{ label: string; tabs: SheetTab<Id>[] }>();
const picked = defineModel<Id>({ required: true });
</script>

<template>
  <div class="tabs" :aria-label="label" role="tablist">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      class="tab plain-button focusable"
      :aria-selected="picked === tab.id"
      role="tab"
      type="button"
      @click="picked = tab.id"
    >
      {{ tab.label }} <span class="count">{{ tab.count }}</span>
    </button>
  </div>
</template>

<style scoped>
.tabs {
  @apply grid grid-cols-2 gap-0.5 rounded-md bg-surface-raised p-0.5;
}

.tab {
  @apply h-6.5 rounded-sm border-0 bg-transparent ink-text-caption font-medium text-ink-secondary;
}

.tab[aria-selected="true"] {
  @apply bg-surface text-ink;
}

.count {
  @apply ink-text-meta font-mono font-medium;
}
</style>

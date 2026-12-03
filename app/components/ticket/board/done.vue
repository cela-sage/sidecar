<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { TaskMeta } from "~/utils/tasks";

const { tickets } = defineProps<{ tickets: TaskMeta[] }>();

const SHOWN = 3;

const nav = $nav();
const isOpen = ref(false);
const shown = computed(() => (isOpen.value ? tickets : tickets.slice(0, SHOWN)));
</script>

<template>
  <div class="done">
    <button
      v-for="meta in shown"
      :key="meta.slug"
      class="row plain-button focusable"
      type="button"
      @click="nav.go({ kind: 'ticket', slug: meta.slug })"
    >
      <Icon class="check" name="check" :size="14" /><span class="title">{{ meta.title }}</span>
    </button>
    <button
      v-if="tickets.length > SHOWN"
      class="row more plain-button focusable"
      type="button"
      @click="isOpen = !isOpen"
    >
      {{ isOpen ? "Show fewer" : `${tickets.length - SHOWN} more` }}
    </button>
  </div>
</template>

<style scoped>
.done {
  @apply flex flex-col;
}

.row {
  @apply flex items-start gap-2 rounded-md border-0 bg-transparent px-2 py-1.5 text-left ink-text-small text-ink-secondary hover:bg-surface-raised hover:text-ink;
}

.check {
  @apply mt-0.5 flex-none text-ink-tertiary;
}

.title {
  @apply min-w-0 flex-1;
}

.more {
  @apply pl-7.5 text-ink-tertiary;
}
</style>

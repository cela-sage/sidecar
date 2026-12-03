<script lang="ts" setup>
import type { SessionCommand } from "~~/shared/types/command";

const { cursor, rows } = defineProps<{ cursor: number; rows: SessionCommand[] }>();
const emit = defineEmits<{ pick: [row: SessionCommand]; point: [at: number] }>();
</script>

<template>
  <div class="commands" role="listbox" aria-label="Commands and skills" data-region="composer-commands">
    <button
      v-for="(row, at) in rows"
      :key="row.name"
      class="row plain-button focusable"
      :aria-selected="at === cursor"
      role="option"
      type="button"
      @mousedown.prevent
      @mousemove="emit('point', at)"
      @click="emit('pick', row)"
    >
      <span class="name">/{{ row.name }}</span>
      <span class="about">{{ row.description }}</span>
      <span v-if="SlashCommand.tagOf(row)" class="tag mono-meta">{{ SlashCommand.tagOf(row) }}</span>
      <span v-if="row.screen === 'always'" class="tag mono-meta">terminal</span>
    </button>
  </div>
</template>

<style scoped>
.commands {
  @apply flex max-h-60 flex-col gap-px overflow-y-auto rounded-lg bg-surface p-1.5 shadow-float ring-1 ring-line-strong;
}

.row {
  @apply flex h-8 flex-none items-baseline gap-2.5 rounded-md border-0 bg-transparent px-2 text-left;
}

.row[aria-selected="true"] {
  @apply bg-surface-raised;
}

.name {
  @apply flex-none ink-text-meta font-mono font-medium text-ink;
}

.about {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.tag {
  @apply flex-none text-ink-tertiary normal-case;
}
</style>

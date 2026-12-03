<script lang="ts" setup>
import { Badge } from "@cela/design";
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
      <Badge v-if="SlashCommand.tagOf(row)" class="tag">{{ SlashCommand.tagOf(row) }}</Badge>
      <Badge v-if="row.screen === 'always'" class="tag">terminal</Badge>
    </button>
  </div>
</template>

<style scoped>
.commands {
  @apply flex max-h-60 flex-col gap-px overflow-y-auto rounded-md border border-line bg-surface-raised p-1 shadow-float [--ink-fill:var(--surface)];
}

.row {
  @apply flex h-8 flex-none items-center gap-2.5 rounded-sm border-0 bg-transparent px-2 text-left;
}

.row[aria-selected="true"] {
  @apply bg-line;
}

.name {
  @apply flex-none ink-text-meta font-mono font-medium text-ink;
}

.about {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.tag {
  @apply flex-none;
}
</style>

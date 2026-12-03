<script lang="ts" setup>
import type { MentionRow } from "~/utils/mentions";

const { cursor, label, none, rows } = defineProps<{
  cursor: number;
  label: string;
  none: string;
  rows: MentionRow[];
}>();
const emit = defineEmits<{ pick: [row: MentionRow]; point: [at: number] }>();

const startsGroup = (at: number): boolean => at === 0 || rows[at - 1]?.group !== rows[at]?.group;
</script>

<template>
  <div class="mentions" role="listbox" :aria-label="label" data-region="composer-mentions">
    <p v-if="!rows.length" class="none">{{ none }}</p>
    <template v-for="(row, at) in rows" :key="row.id">
      <span v-if="startsGroup(at)" class="section mono-meta">{{ row.group }}</span>
      <OrgRow
        v-if="row.mark"
        :id="row.id"
        :is-selected="at === cursor"
        :mark="row.mark"
        :name="row.name"
        @mousemove="emit('point', at)"
        @mousedown.prevent
        @open="emit('pick', row)"
      />
      <button
        v-else
        :id="row.id"
        class="ticket plain-button focusable"
        :data-selected="at === cursor"
        role="option"
        :aria-selected="at === cursor"
        type="button"
        @mousemove="emit('point', at)"
        @mousedown.prevent
        @click="emit('pick', row)"
      >
        <TicketKind />
        <span class="name">{{ row.name }}</span>
      </button>
    </template>
  </div>
</template>

<style scoped>
.mentions {
  @apply flex max-h-50 flex-col gap-px overflow-y-auto rounded-lg bg-surface p-1.5 shadow-float ring-1 ring-line-strong;
}

.section {
  @apply flex h-6 flex-none items-center px-1.5 text-ink-tertiary normal-case;
}

.none {
  @apply m-0 p-2 ink-text-caption text-ink-secondary;
}

.ticket {
  @apply flex h-7 min-w-0 flex-none items-center gap-2 rounded-lg border-0 bg-transparent px-1.5 text-left text-ink;
}

.ticket[data-selected="true"] {
  @apply bg-surface-raised;
}

.name {
  @apply min-w-0 truncate ink-text-caption;
}
</style>

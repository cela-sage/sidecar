<script lang="ts" setup>
import { Users } from "@lucide/vue";
import type { ChannelPick } from "~/utils/channel-picker";

const { cursor, rows } = defineProps<{ cursor: number; rows: ChannelPick[] }>();
const emit = defineEmits<{ pick: [row: ChannelPick]; point: [at: number] }>();

const HEADS: Record<ChannelPick["section"], { title: string; sub: string }> = {
  in: { title: "In this channel", sub: "@ interrupts its turn, and wakes it when offline" },
  out: { title: "Outside the channel", sub: "only you and the Assistant · one read each" },
};

const startsSection = (at: number): boolean => at === 0 || rows[at - 1]?.section !== rows[at]?.section;
</script>

<template>
  <div class="roster" role="listbox" aria-label="Mention" data-region="channel-mentions">
    <p v-if="!rows.length" class="none">Nobody in the channel or the tree matches that.</p>
    <template v-for="(row, at) in rows" :key="row.key">
      <div v-if="startsSection(at)" class="head">
        <span class="head-title mono-meta">{{ HEADS[row.section].title }}</span>
        <span class="head-sub">{{ HEADS[row.section].sub }}</span>
      </div>
      <div
        class="option"
        role="option"
        :aria-selected="at === cursor"
        @mousedown.prevent
        @mousemove="emit('point', at)"
        @click="emit('pick', row)"
      >
        <ChannelFace v-if="row.speaker" is-bare :size="20" :speaker="row.speaker" />
        <span v-else class="everyone" aria-hidden="true"><UiIcon :icon="Users" size="xs" /></span>
        <span class="name">{{ row.name }}</span>
        <span v-if="row.speaker?.role" class="role">{{ row.speaker.role }}</span>
        <span class="work">{{ row.work }}</span>
        <span class="note" :data-urgent="row.isUrgent">{{ row.note }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.roster {
  @apply flex max-h-80 max-w-115 flex-col gap-0.5 overflow-y-auto rounded-lg bg-surface p-1 shadow-float ring-1 ring-line;
}

.head {
  @apply flex items-baseline gap-2 px-2 pt-2 pb-1;
}

.head-title {
  @apply text-ink-tertiary;
}

.head-sub {
  @apply ink-text-caption text-ink-secondary;
}

.option {
  @apply flex h-8.5 flex-none cursor-pointer items-center gap-2.25 rounded-md px-2;
}

.option[aria-selected="true"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .option:hover {
    @apply bg-surface-raised;
  }
}

.everyone {
  @apply inline-flex size-5 flex-none items-center justify-center rounded-sm bg-surface-raised text-ink-secondary;
}

.name {
  @apply flex-none ink-text-caption font-medium font-medium;
}

.role {
  @apply flex-none rounded-xs bg-surface-raised px-1.25 py-px ink-text-meta font-medium tracking-wide text-ink-secondary;
}

.work {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.note {
  @apply flex-none ink-text-meta font-medium text-ink-secondary;
}

.note[data-urgent="true"] {
  @apply text-danger;
}

.none {
  @apply m-0 p-2 ink-text-caption text-ink-secondary;
}
</style>

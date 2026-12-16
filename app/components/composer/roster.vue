<script lang="ts" setup>
import { Icon, MenuItem, MenuLabel, MenuList } from "@cela/design";
import type { ChannelPick } from "~/utils/channel-picker";

const { cursor, rows } = defineProps<{ cursor: number; rows: ChannelPick[] }>();
const emit = defineEmits<{ pick: [row: ChannelPick]; point: [at: number] }>();

const HEADS: Record<ChannelPick["section"], { title: string; sub: string }> = {
  in: { title: "In this channel", sub: "@ interrupts its turn, and wakes it when offline" },
  out: { title: "Outside the channel", sub: "only you and the Chief of Staff · one read each" },
};

const startsSection = (at: number): boolean => at === 0 || rows[at - 1]?.section !== rows[at]?.section;
</script>

<template>
  <MenuList class="roster" :autofocus="false" data-region="channel-mentions" label="Mention">
    <p v-if="!rows.length" class="none">Nobody in the channel or the tree matches that.</p>
    <template v-for="(row, at) in rows" :key="row.key">
      <MenuLabel v-if="startsSection(at)">
        {{ HEADS[row.section].title }} <span class="sub">{{ HEADS[row.section].sub }}</span>
      </MenuLabel>
      <MenuItem :current="at === cursor" @click="emit('pick', row)" @mousedown.prevent @mousemove="emit('point', at)">
        <span class="line">
          <ChannelFace v-if="row.speaker" is-bare :size="20" :speaker="row.speaker" />
          <span v-else class="everyone" aria-hidden="true"><Icon name="users" :size="12" /></span>
          <span class="name">{{ row.name }}</span>
          <OrgRoleTag :role="row.speaker?.role" />
          <span class="work">{{ row.work }}</span>
        </span>
        <template #end>
          <span class="note" :data-urgent="row.isUrgent">{{ row.note }}</span>
        </template>
      </MenuItem>
    </template>
  </MenuList>
</template>

<style scoped>
.roster {
  @apply max-h-80 max-w-115 overflow-y-auto;
}

.sub {
  @apply ml-1 ink-text-caption tracking-normal text-ink-secondary normal-case;
}

.line {
  @apply flex min-w-0 items-center gap-2.25;
}

.everyone {
  @apply inline-flex size-5 flex-none items-center justify-center rounded-sm bg-surface text-ink-secondary;
}

.name {
  @apply flex-none ink-text-caption font-medium;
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

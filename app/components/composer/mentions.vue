<script lang="ts" setup>
import { MenuItem, MenuLabel, MenuList } from "@cela/design";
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
  <MenuList class="mentions" :autofocus="false" data-region="composer-mentions" :label="label">
    <p v-if="!rows.length" class="none">{{ none }}</p>
    <template v-for="(row, at) in rows" :key="row.id">
      <MenuLabel v-if="startsGroup(at)">{{ row.group }}</MenuLabel>
      <MenuItem
        :current="at === cursor"
        :icon="row.mark ? 'message' : 'ticket'"
        @click="emit('pick', row)"
        @mousedown.prevent
        @mousemove="emit('point', at)"
      >
        <span class="name">{{ row.name }}</span>
        <template v-if="row.mark" #end>
          <span class="key">{{ row.id }}</span>
        </template>
      </MenuItem>
    </template>
  </MenuList>
</template>

<style scoped>
.mentions {
  @apply max-h-50 overflow-y-auto;
}

.name {
  @apply truncate;
}

.key {
  @apply flex-none ink-text-meta font-mono text-ink-tertiary;
}

.none {
  @apply m-0 p-2 ink-text-caption text-ink-secondary;
}
</style>

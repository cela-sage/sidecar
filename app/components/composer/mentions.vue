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
const iconOf = (row: MentionRow): "message" | "ticket" | undefined => {
  if (row.agent) return undefined;
  return row.mark ? "message" : "ticket";
};
</script>

<template>
  <MenuList class="mentions" :autofocus="false" data-region="composer-mentions" :label="label">
    <p v-if="!rows.length" class="none state-line">{{ none }}</p>
    <template v-for="(row, at) in rows" :key="row.id">
      <MenuLabel v-if="startsGroup(at)">{{ row.group }}</MenuLabel>
      <MenuItem
        :current="at === cursor"
        :icon="iconOf(row)"
        @click="emit('pick', row)"
        @mousedown.prevent
        @mousemove="emit('point', at)"
      >
        <span class="line">
          <OrgAgentIcon v-if="row.agent" :icon="row.agent.icon" :name="row.agent.name" :role="row.role" :size="16" />
          <OrgRoleTag v-if="row.agent" :role="row.role" />
          <span class="name">{{ row.name }}</span>
        </span>
        <template v-if="row.detail" #end>
          <span class="title">{{ cutAtWord(row.detail) }}</span>
        </template>
      </MenuItem>
    </template>
  </MenuList>
</template>

<style scoped>
.mentions {
  @apply max-h-50 overflow-y-auto;
}

.line {
  @apply flex min-w-0 items-center gap-2;
}

.name {
  @apply truncate;
}

.title {
  @apply min-w-0 truncate ink-text-caption text-ink-secondary;
}

.none {
  @apply p-2;
}
</style>

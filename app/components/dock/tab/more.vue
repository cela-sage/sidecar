<script lang="ts" setup>
import { Icon, MenuItem, MenuList } from "@cela/design";
import type { DockTab } from "~~/shared/types/dock";

const ROWS = 9;

const { tabs } = defineProps<{ tabs: DockTab[] }>();

const dock = $dock();
const hasMarks = computed(() => tabs.some((one) => one.kind !== "shell"));
const hasFailed = computed(() => tabs.some((one) => one.status === "failed"));

const pick = (tab: DockTab, close: () => void): void => {
  close();
  dock.open(tab);
};
</script>

<template>
  <Popover align="start" class="more" placement="bottom" width="w-64">
    <template #trigger="{ open }">
      <button class="count plain-button focusable" type="button" aria-haspopup="menu" :aria-expanded="open">
        <RunStatusMark v-if="hasFailed" dot status="failed" />
        {{ tabs.length }} more
        <Icon name="chevronDown" :size="14" />
      </button>
    </template>
    <template #default="{ close }">
      <MenuList label="The tabs that don't fit" :rows="ROWS">
        <MenuItem v-for="tab in tabs" :key="tab.id" @click="pick(tab, close)">
          <template v-if="hasMarks" #lead>
            <span class="lead"><DockTabMark :tab="tab" /></span>
          </template>
          {{ dock.labelOf(tab) }}
        </MenuItem>
      </MenuList>
    </template>
  </Popover>
</template>

<style scoped>
.more {
  @apply flex-none;
}

.count {
  @apply inline-flex h-7 flex-none items-center gap-1.75 rounded-lg px-2.5 ink-text-meta whitespace-nowrap text-ink-secondary transition-colors duration-instant ease-out;
}

.count:hover {
  @apply bg-ink/5 text-ink;
}

/* A run that ended has no mark, and its name still lines up with the others. */
.lead {
  @apply inline-flex min-w-4 flex-none items-center justify-center;
}
</style>

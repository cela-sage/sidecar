<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const dock = $dock();
const runs = $runs();
const { isOpening, open } = useDockShell();

const opening = (isOpen: boolean): void => {
  if (!isOpen && dock.front.project) void runs.load(dock.front.key);
};
</script>

<template>
  <Tooltip v-if="dock.tool === 'terminal'" kbd="⌘T" label="New terminal">
    <IconButton :disabled="isOpening" icon="plus" label="New terminal" size="sm" @click="open" />
  </Tooltip>
  <Popover v-else-if="dock.front.project" align="start" placement="bottom" width="w-88">
    <template #trigger="{ open: isOpen }">
      <Tooltip label="Run something else">
        <IconButton
          aria-haspopup="menu"
          :aria-expanded="isOpen"
          icon="plus"
          label="Run something else"
          size="sm"
          @click="opening(isOpen)"
        />
      </Tooltip>
    </template>
    <template #default="{ close }">
      <RunMenu @close="close" />
    </template>
  </Popover>
</template>

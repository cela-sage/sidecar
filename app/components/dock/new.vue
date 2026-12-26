<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { isOpening } = defineProps<{ isOpening: boolean }>();
const emit = defineEmits<{ shell: [] }>();

const runs = $runs();
const { project } = useFrontRun();

const opening = (isOpen: boolean): void => {
  if (!isOpen && project.value.project) void runs.load(project.value.key);
};

const openShell = (close: () => void): void => {
  close();
  emit("shell");
};
</script>

<template>
  <Popover align="start" placement="top" width="w-88">
    <template #trigger="{ open }">
      <Tooltip label="New terminal, or something to run">
        <IconButton
          aria-haspopup="menu"
          :aria-expanded="open"
          :disabled="isOpening"
          icon="plus"
          label="New"
          size="sm"
          @click="opening(open)"
        />
      </Tooltip>
    </template>
    <template #default="{ close }">
      <RunMenu @close="close" @shell="openShell(close)" />
    </template>
  </Popover>
</template>

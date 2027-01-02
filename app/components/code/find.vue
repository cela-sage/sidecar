<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";

const emit = defineEmits<{ pick: [path: string] }>();

const { branches } = $code();
const isOpen = ref(false);

const pick = (path: string): void => {
  isOpen.value = false;
  emit("pick", `${branches.opened.path}/${path}`);
};

useShortcuts({ "Mod+P": () => (isOpen.value = true) });
</script>

<template>
  <Popover v-model:open="isOpen" align="end" placement="bottom" :width="96">
    <template #trigger>
      <Tooltip kbd="⌘P" label="Go to a file">
        <IconButton icon="search" label="Go to a file" />
      </Tooltip>
    </template>
    <CodePaths label="Go to a file" @pick="pick" />
  </Popover>
</template>

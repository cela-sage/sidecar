<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const chrome = useChrome();
const isOpen = computed(() => !!chrome.view.current.value);
const label = computed(() => (isOpen.value ? "Close what they made" : "What they made"));
const toggle = (): void => {
  if (isOpen.value) chrome.view.close();
  else chrome.view.open();
};
</script>

<template>
  <Tooltip v-if="chrome.view.faces.value.length" :label="label">
    <IconButton icon="layers" :label="label" :pressed="isOpen" @click="toggle" />
  </Tooltip>
</template>

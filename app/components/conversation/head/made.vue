<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const stage = $face();
const isOpen = computed(() => !!stage.current);
const label = computed(() => (isOpen.value ? "Close what they made" : "What they made"));
const toggle = (): void => {
  if (isOpen.value) stage.close();
  else stage.open();
};
</script>

<template>
  <Tooltip v-if="stage.faces.length" :label="label">
    <IconButton icon="layers" :label="label" :pressed="isOpen" @click="toggle" />
  </Tooltip>
</template>

<script lang="ts" setup>
import type { Side } from "@cela/design";

const { lights, side = "bottom", width = "w-75" } = defineProps<{ lights?: string; side?: Side; width?: string }>();

const isOpen = defineModel<boolean>("open", { default: false });

const menu = $conversationMenu();

const unlight = (): void => {
  if (lights && menu.peeking === lights) menu.peeking = undefined;
};

watch(isOpen, (now) => {
  if (now && lights) menu.peeking = lights;
  else unlight();
});

onScopeDispose(unlight);
</script>

<template>
  <Popover v-model:open="isOpen" align="start" hover :placement="side" :width="width">
    <template #trigger>
      <slot />
    </template>
    <slot name="card" />
  </Popover>
</template>

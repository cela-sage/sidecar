<script lang="ts" setup>
import { MenuList, Popover, type PopoverPoint } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

defineOptions({ inheritAttrs: false });
const { label = "Context menu", width = "w-56" } = defineProps<{ label?: string; width?: string }>();

const isShown = ref(false);
const point = ref<PopoverPoint>({ x: 0, y: 0 });

const openAt = (x: number, y: number): void => {
  point.value = { x, y };
  isShown.value = true;
};

const close = (): void => {
  isShown.value = false;
};

useShortcuts({ Tab: close }, { dismiss: close, layer: Layer.Overlay, when: isShown });

defineExpose({ close, openAt });
</script>

<template>
  <Popover v-model:open="isShown" align="start" :at="point" :gap="0">
    <MenuList v-bind="$attrs" :class="width" :label="label">
      <slot :close="close" />
    </MenuList>
  </Popover>
</template>

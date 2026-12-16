<script lang="ts" setup>
import { Popover, type Align, type PopoverPoint, type Side } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const {
  align = "center",
  anchor,
  at,
  block = false,
  hover = false,
  inline = false,
  label,
  offset = 8,
  placement = "right",
  width = "w-64",
} = defineProps<{
  align?: Align;
  anchor?: HTMLElement;
  at?: PopoverPoint;
  block?: boolean;
  estimatedHeight?: number;
  hover?: boolean;
  inline?: boolean;
  label?: string;
  offset?: number;
  placement?: Side;
  width?: string;
}>();

const isOpen = defineModel<boolean>("open", { default: false });

const close = (): void => {
  isOpen.value = false;
};

const open = (): void => {
  isOpen.value = true;
};

const toggle = (): void => {
  isOpen.value = !isOpen.value;
};

// Escape reaches the sidecar's layers only when the focus is outside the panel, where Ink's own key never fires.
useShortcuts({}, { dismiss: close, layer: Layer.Overlay, when: isOpen });

defineExpose({ close, open, toggle });
</script>

<template>
  <Popover
    v-model:open="isOpen"
    :align="align"
    :anchor="anchor"
    :at="at"
    :block="block"
    :gap="offset"
    :hover="hover"
    :inline="inline"
    :label="label"
    :side="placement"
  >
    <template v-if="$slots.trigger" #trigger>
      <slot :open="isOpen" name="trigger" />
    </template>
    <template #default="{ close: shut }">
      <div :class="width" class="card">
        <slot :close="shut" />
      </div>
    </template>
  </Popover>
</template>

<style scoped>
.card {
  @apply flex min-h-0 flex-col;
}
</style>

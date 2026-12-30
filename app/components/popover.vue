<script lang="ts" setup>
import { Popover, type Align, type PopoverPoint, type Side } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const {
  align = "center",
  anchor,
  at,
  beside = false,
  block = false,
  from,
  hover = false,
  inline = false,
  label,
  offset = 8,
  placement = "right",
  width = 64,
} = defineProps<{
  align?: Align;
  anchor?: HTMLElement;
  at?: PopoverPoint;
  beside?: boolean;
  block?: boolean;
  from?: HTMLElement;
  hover?: boolean;
  inline?: boolean;
  label?: string;
  offset?: number;
  placement?: Side;
  width?: number | "auto" | "full";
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

// Escape reaches Sidecar's layers only when the focus is outside the panel, where Ink's own key never fires.
useShortcuts({}, { dismiss: close, layer: Layer.Overlay, when: isOpen });

$rail().holdFor(isOpen);

defineExpose({ close, open, toggle });
</script>

<template>
  <Popover
    v-model:open="isOpen"
    :align="align"
    :anchor="anchor"
    :at="at"
    :beside="beside"
    :block="block"
    :from="from"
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
      <div class="card" :data-width="width" :style="{ '--units': width }">
        <slot :close="shut" />
      </div>
    </template>
  </Popover>
</template>

<style scoped>
.card {
  @apply flex min-h-0 w-[calc(var(--spacing)*var(--units))] max-w-[calc(100vw-16px)] min-w-full flex-col;
}

.card[data-width="auto"] {
  @apply w-auto;
}

.card[data-width="full"] {
  @apply w-full;
}
</style>

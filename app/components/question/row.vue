<script lang="ts" setup>
import { Icon } from "@cela/design";

const {
  description,
  isDanger = false,
  isPicked = false,
  label = "",
  mark,
} = defineProps<{
  description?: string;
  isDanger?: boolean;
  isPicked?: boolean;
  label?: string;
  mark?: string;
}>();
defineSlots<{ default?: () => unknown }>();
</script>

<template>
  <component
    :is="$slots.default ? 'label' : 'button'"
    class="row plain-button focusable"
    :data-danger="isDanger"
    :type="$slots.default ? undefined : 'button'"
  >
    <slot>
      <span class="words">
        <span class="label">{{ label }}</span>
        <span v-if="description" class="does">{{ description }}</span>
      </span>
      <span v-if="mark" class="mark">{{ mark }}</span>
    </slot>
    <Icon v-if="isPicked" class="picked" name="check" />
  </component>
</template>

<style scoped>
.row {
  @apply m-0 box-border flex w-full cursor-pointer flex-wrap items-center gap-x-3 rounded-lg bg-(--answer-fill) px-3.5 py-2.5 text-left text-ink transition-colors duration-quick ease-out [--answer-fill:var(--ink-fill,var(--surface-raised))];
}

.row:hover:not(:disabled) {
  background: color-mix(in srgb, var(--ink) 9%, var(--answer-fill));
}

.row:disabled {
  @apply cursor-default text-ink-disabled;
}

.words {
  @apply flex min-w-0 flex-[1_1_--spacing(40)] flex-col wrap-anywhere;
}

.label {
  @apply font-medium;
}

.row[data-danger="true"] .label {
  @apply text-danger;
}

.does,
.mark {
  @apply ink-text-small text-pretty text-ink-secondary;
}

.mark,
.picked {
  @apply flex-none;
}
</style>

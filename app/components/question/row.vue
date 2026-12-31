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
    class="row focusable"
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
  @apply answer flex w-full flex-wrap items-center gap-x-3 px-3.5 py-2.5;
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

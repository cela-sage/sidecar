<script lang="ts" setup>
import { Icon } from "@cela/design";

const {
  description,
  isDanger = false,
  isMain = false,
  isMulti = false,
  isPicked = false,
  label = "",
  mark,
} = defineProps<{
  description?: string;
  isDanger?: boolean;
  isMain?: boolean;
  isMulti?: boolean;
  isPicked?: boolean;
  label?: string;
  mark?: string;
}>();

const sign = computed(() => {
  if (isPicked) return "picked";
  return isMulti ? "open" : "send";
});
</script>

<template>
  <button class="row focusable" :data-danger="isDanger" :data-main="isMain" type="button">
    <span class="said">
      <span class="words">
        <span class="label">{{ label }}</span>
        <span v-if="description" class="does">{{ description }}</span>
      </span>
      <span v-if="mark" class="does">{{ mark }}</span>
    </span>
    <span class="sign" :data-sign="sign">
      <Icon v-if="sign !== 'open'" :name="sign === 'picked' ? 'check' : 'arrowUp'" />
    </span>
  </button>
</template>

<style scoped>
.row {
  @apply answer flex w-full cursor-pointer items-center gap-3 py-2 pr-2 pl-4;
  border-radius: --spacing(5.5);
}

.said {
  @apply flex min-w-0 flex-1 flex-wrap items-center gap-x-3;
}

.words {
  @apply flex min-w-0 flex-[1_1_--spacing(40)] flex-col wrap-anywhere;
}

.label {
  @apply font-medium;
}

.row[data-danger="true"]:enabled .label {
  @apply text-danger;
}

.does {
  @apply ink-text-small text-pretty text-current/80;
}

.sign {
  @apply box-border grid size-7 flex-none place-items-center rounded-full bg-current/12 transition-colors duration-quick ease-out;
}

.sign[data-sign="open"] {
  @apply border border-current/60 bg-transparent;
}

.row:enabled:hover .sign[data-sign="send"],
.sign[data-sign="picked"] {
  @apply bg-invert text-on-invert;
}

.row:enabled:is([data-main="true"], :active) .sign[data-sign] {
  @apply bg-on-invert text-invert;
}

.row:disabled {
  @apply cursor-default;
}
</style>

<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { PressLine } from "~/utils/press";

const {
  description,
  isDanger = false,
  isMain = false,
  isMulti = false,
  isPicked = false,
  label = "",
  lines = [],
  mark,
} = defineProps<{
  description?: string;
  isDanger?: boolean;
  isMain?: boolean;
  isMulti?: boolean;
  isPicked?: boolean;
  label?: string;
  lines?: PressLine[];
  mark?: string;
}>();

const names = $names();

const sign = computed(() => {
  if (isPicked) return "picked";
  return isMulti ? "open" : "send";
});
</script>

<template>
  <button class="row focusable" :data-danger="isDanger" :data-main="isMain" type="button">
    <span class="said">
      <span class="named">
        <span class="label">{{ names.named(label) }}</span>
        <span v-if="mark" class="does">{{ mark }}</span>
      </span>
      <span v-if="description" class="does">{{ names.named(description) }}</span>
      <PressDeeds class="lines" :lines="lines" />
    </span>
    <span class="sign" :data-sign="sign">
      <Icon v-if="sign !== 'open'" :name="sign === 'picked' ? 'check' : 'arrowUp'" />
    </span>
  </button>
</template>

<style scoped>
.row {
  @apply answer flex w-full cursor-pointer items-center gap-3 py-2.5 pr-3 pl-4;
  border-radius: --spacing(6);
}

.said {
  @apply flex min-w-0 flex-1 flex-col wrap-anywhere;
}

.named {
  @apply flex flex-wrap items-baseline justify-between gap-x-3;
}

.label {
  @apply font-medium;
}

.row[data-danger="true"][data-main="false"]:enabled .label {
  @apply text-danger;
}

.does {
  @apply ink-text-small text-pretty text-current/80;
}

.said .lines {
  @apply mt-0.5 text-current/80;
}

.sign {
  @apply box-border grid size-7 flex-none place-items-center rounded-full bg-current/12 transition-colors duration-quick ease-out;
}

.sign[data-sign="open"] {
  @apply border border-current/60 bg-transparent;
}

.row[data-main="false"]:enabled:hover .sign[data-sign="send"],
.row[data-main="false"] .sign[data-sign="picked"] {
  @apply bg-invert text-on-invert;
}

.row[data-main="true"] .sign {
  @apply bg-on-invert text-invert;
}

.row:disabled {
  @apply cursor-default;
}
</style>

<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { PressLine } from "~/utils/press";

const { lines, warn = "" } = defineProps<{ lines: PressLine[]; warn?: string }>();
</script>

<template>
  <div v-if="warn" class="line" data-warns="true" role="alert">
    <Icon class="mark" name="triangleAlert" :size="14" />
    <span>{{ warn }}</span>
  </div>
  <div v-else-if="lines.length" class="lines">
    <div v-for="{ icon, isCode, text } in lines" :key="text" class="line">
      <Icon class="mark" :name="icon" :size="14" />
      <component :is="isCode ? 'code' : 'span'" class="text">{{ text }}</component>
    </div>
  </div>
</template>

<style scoped>
.lines {
  @apply flex w-full flex-col gap-0.5;
}

.line {
  @apply flex w-full items-start justify-end gap-1.5 pr-4 ink-text-small text-ink-secondary;
}

.line[data-warns="true"] {
  @apply text-caution;
}

.mark {
  @apply mt-0.5 flex-none;
}

.text {
  @apply max-h-18 min-w-0 overflow-hidden wrap-anywhere;
}

code.text {
  @apply font-mono;
}
</style>

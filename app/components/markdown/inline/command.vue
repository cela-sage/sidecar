<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const { text } = defineProps<{ text: string }>();

const copy = useCopy();
</script>

<template>
  <Tooltip label="Copy">
    <button class="command focusable" type="button" @click="copy(text)">
      <slot />
      <Icon class="mark" name="copy" :size="12" />
    </button>
  </Tooltip>
</template>

<style scoped>
.command {
  @apply inline-flex cursor-pointer items-center gap-2 rounded-sm border-0 bg-surface-raised py-0.5 pr-1.5 pl-2 align-middle ink-text-caption font-mono text-ink;
}

.mark {
  @apply text-ink-tertiary;
}
</style>

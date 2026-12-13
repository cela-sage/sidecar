<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const { text } = defineProps<{ text: string }>();

const copied = ref(false);

const copy = async (): Promise<void> => {
  await navigator.clipboard.writeText(text);
  copied.value = true;
};
</script>

<template>
  <Tooltip :label="copied ? 'Copied' : 'Copy'">
    <button class="command focusable" type="button" @click="copy" @mouseleave="copied = false">
      <slot />
      <Icon class="mark" :name="copied ? 'check' : 'copy'" :size="12" />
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

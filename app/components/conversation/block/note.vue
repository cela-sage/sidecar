<script lang="ts" setup>
import { Tooltip } from "@cela/design";

const { text, tip = "" } = defineProps<{ text: string; tip?: string }>();
</script>

<template>
  <p class="note">
    <Tooltip :label="tip" :open="tip ? undefined : false">
      <span>{{ text }}</span>
    </Tooltip>
  </p>
</template>

<style scoped>
.note {
  @apply m-0 self-center py-1 text-center ink-text-small text-pretty text-ink-tertiary;
}
</style>

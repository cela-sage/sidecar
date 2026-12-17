<script lang="ts" setup>
import { Chip, Tooltip } from "@cela/design";

const { text } = defineProps<{ text: string }>();

const copy = useCopy();
</script>

<template>
  <Tooltip label="Copy">
    <Chip class="command" icon="copy" mono @click="copy(text)"><slot /></Chip>
  </Tooltip>
</template>

<style scoped>
.command {
  @apply align-middle;
}
</style>

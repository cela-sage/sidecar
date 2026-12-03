<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { text } = defineProps<{ text: string }>();
const copy = useCopy();
</script>

<template>
  <Tooltip label="Copy">
    <IconButton icon="copy" label="Copy" size="sm" @click="copy(text)" />
  </Tooltip>
</template>

<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { text } = defineProps<{ text: string }>();
const copy = useCopy();
const names = $names();
</script>

<template>
  <Tooltip label="Copy">
    <IconButton icon="copy" label="Copy" size="sm" @click="copy(names.named(text))" />
  </Tooltip>
</template>

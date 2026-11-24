<script lang="ts" setup>
import { Copy } from "@lucide/vue";

const { text } = defineProps<{ text: string }>();
const copy = useCopy();
</script>

<template>
  <UiIconButton aria-label="Copy" data-tip="Copy" :icon="Copy" size="xs" @click="copy(text)" />
</template>

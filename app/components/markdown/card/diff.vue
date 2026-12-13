<script lang="ts" setup>
import { DiffBlock } from "@cela/design";
import { InkRows } from "~/utils/markdown";

const { file, text } = defineProps<{ file: string; text: string }>();
</script>

<template>
  <DiffBlock class="block" :file="file" :lines="InkRows.diff(text)" />
</template>

<style scoped>
.block {
  @apply mb-[1lh];
}
</style>

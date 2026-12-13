<script lang="ts" setup>
import { Timeline } from "@cela/design";
import { InkRows } from "~/utils/markdown";

const { text } = defineProps<{ text: string }>();
</script>

<template>
  <Timeline class="block" :items="InkRows.timeline(text)" />
</template>

<style scoped>
.block {
  @apply mb-[1lh];
}
</style>

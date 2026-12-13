<script lang="ts" setup>
import { BriefCard } from "@cela/design";
import { InkRows } from "~/utils/markdown";

const { title = "Brief" } = defineProps<{ text: string; title?: string }>();
</script>

<template>
  <BriefCard class="block" :sections="InkRows.brief(text)" :title="title" />
</template>

<style scoped>
.block {
  @apply mb-[1lh];
}
</style>

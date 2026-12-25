<script lang="ts" setup>
import type { SearchSegment } from "~~/shared/types/search";

const { line } = defineProps<{ line: SearchSegment[] }>();
</script>

<template>
  <span v-for="(one, at) in line" :key="at" class="piece" :data-hit="!!one.hit">{{ one.text }}</span>
</template>

<style scoped>
.piece[data-hit="true"] {
  @apply font-medium text-ink;
}
</style>

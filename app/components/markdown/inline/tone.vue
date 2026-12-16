<script lang="ts" setup>
const { tone } = defineProps<{ text: string; tone: "accent" | "error" | "info" | "success" | "warning" }>();
</script>

<template>
  <span class="tone" :data-tone="tone"><slot /></span>
</template>

<style scoped>
.tone[data-tone="error"] {
  @apply text-danger;
}

.tone[data-tone="success"] {
  @apply text-success;
}
</style>

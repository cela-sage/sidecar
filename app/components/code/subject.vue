<script lang="ts" setup>
const { text } = defineProps<{ text: string }>();

const KIND = /^[a-z]+(?:\([^)]*\))?!?: /;

const kind = computed(() => KIND.exec(text)?.[0] ?? "");
</script>

<template>
  <span>
    <span class="kind">{{ kind }}</span>
    {{ text.slice(kind.length) }}
  </span>
</template>

<style scoped>
.kind {
  @apply text-ink-tertiary;
}
</style>

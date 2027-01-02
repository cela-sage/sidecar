<script lang="ts" setup>
const { language, text } = defineProps<{ text: string; language?: string }>();

const lines = useCodeTokens(() => ({ text, ...filled({ language }) }));
</script>

<template>
  <code class="text">
    <template v-for="(line, at) in lines" :key="at">
      <br v-if="at" />
      <span v-for="(part, index) in line" :key="index" :style="{ color: part.color }">{{ part.text }}</span>
    </template>
  </code>
</template>

<style scoped>
.text {
  @apply ink-text-code whitespace-pre-wrap;
}
</style>

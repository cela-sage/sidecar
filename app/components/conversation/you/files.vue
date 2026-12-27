<script lang="ts" setup>
const { conversation, pages, paths } = defineProps<{ conversation: string; pages: string[]; paths: string[] }>();
</script>

<template>
  <div class="files">
    <MarkdownMediaSet v-if="paths.length" :conversation="conversation" is-attached :paths="paths.join('\n')" />
    <MarkdownPage v-for="path in pages" :key="path" :conversation="conversation" :path="path" />
  </div>
</template>

<style scoped>
.files {
  @apply flex w-full flex-col items-end gap-1.25;
}
</style>

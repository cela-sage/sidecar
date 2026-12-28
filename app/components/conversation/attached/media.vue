<script lang="ts" setup>
const {
  conversation,
  isAttached = false,
  paths,
} = defineProps<{ conversation: string; isAttached?: boolean; paths: string[] }>();

const isPictures = computed(() => paths.every((path) => FileKind.of(path) === "image"));
</script>

<template>
  <ConversationAttachedWhole :is-over="isPictures" :is-wide="!isPictures || paths.length > 1">
    <MarkdownMediaSet :conversation="conversation" :is-attached="isAttached" :paths="paths.join('\n')" />
    <template v-if="$slots.aside" #aside><slot name="aside" /></template>
  </ConversationAttachedWhole>
</template>

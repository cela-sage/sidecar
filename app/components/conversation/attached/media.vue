<script lang="ts" setup>
const {
  conversation,
  isAttached = false,
  paths,
} = defineProps<{ conversation: string; isAttached?: boolean; paths: string[] }>();

const isHolding = ref(false);
const isWide = computed(() => paths.length > 1 || paths.some((path) => FileKind.of(path) !== "image"));
</script>

<template>
  <ConversationAttachedWhole :data-empty="!isHolding" :is-wide="isWide">
    <MarkdownMediaSet
      :conversation="conversation"
      :is-attached="isAttached"
      :paths="paths.join('\n')"
      @hold="isHolding = $event"
    />
  </ConversationAttachedWhole>
</template>

<script lang="ts" setup>
const { conversation, text } = defineProps<{ conversation?: string; text: string }>();

if (conversation) provide(ProseKeys.conversation, conversation);

const pieces = computed(() => {
  const out: { text: string; path?: string }[] = [];
  let at = 0;
  for (const { start, end, path } of FileRefs.of(text)) {
    out.push({ text: text.slice(at, start) }, { text: path, path });
    at = end;
  }
  return [...out, { text: text.slice(at) }];
});
</script>

<template>
  <div class="printed">
    <template v-for="(piece, at) in pieces" :key="at">
      <MarkdownFile v-if="piece.path" :path="piece.path">{{ piece.text }}</MarkdownFile>
      <template v-else>{{ piece.text }}</template>
    </template>
  </div>
</template>

<style scoped>
.printed {
  @apply m-0 ml-4 font-mono wrap-anywhere whitespace-pre-wrap text-ink-secondary;
}
</style>

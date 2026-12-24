<script lang="ts" setup>
import { Disclosure } from "@cela/design";

const { conversation, label, row } = defineProps<{ conversation: string; label: string; row?: string }>();

const isOpen = ref(false);
const { data: text, refresh, status } = useApi(() => api.conversation.summary(conversation, row), { immediate: false });
const isMissing = computed(() => status.value === "error");

// The summary is read the first time it opens, and kept for every later open.
watch(isOpen, (now) => {
  if (now && !text.value) void refresh();
});
</script>

<template>
  <Disclosure v-model:open="isOpen" class="summary" :label="label">
    <MarkdownMessage v-if="text" class="body" :conversation="conversation" :value="text" />
    <p v-else-if="isMissing" class="quiet">The summary is no longer in the transcript</p>
    <p v-else class="quiet">Reading the summary</p>
  </Disclosure>
</template>

<style scoped>
.body {
  @apply max-h-96 w-full overflow-y-auto rounded-lg bg-surface-raised px-3.5 py-2.25 ink-text-small;
}

.quiet {
  @apply m-0 px-2 ink-text-meta text-ink-tertiary;
}
</style>

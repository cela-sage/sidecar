<script lang="ts" setup>
import { IconButton, Tabs, Tooltip } from "@cela/design";

const LABELS: Record<Face, string> = { artifacts: "Made", files: "Files", history: "History", review: "Changes" };

const chrome = useChrome();
const tabs = computed(() => chrome.view.faces.value.map((face) => ({ id: face, label: LABELS[face] })));
const current = computed({
  get: () => chrome.view.current.value ?? "",
  set: (id: string) => {
    const face = chrome.view.faces.value.find((one) => one === id);
    if (face) chrome.view.set(face);
  },
});
</script>

<template>
  <header class="head window-head">
    <Tabs v-model="current" label="What they made" :tabs="tabs" />
    <Tooltip label="Back to the chat">
      <IconButton icon="minimize" label="Back to the chat" @click="chrome.view.close()" />
    </Tooltip>
  </header>
</template>

<style scoped>
.head {
  @apply flex h-16 flex-none items-center justify-between gap-3 border-b border-b-line px-3.5;
}
</style>

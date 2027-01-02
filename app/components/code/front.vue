<script lang="ts" setup>
import { useShortcuts } from "~/composables/chrome/shortcut";

const { branches, tabs } = $code();
const actions = shallowRef<HTMLElement>();
provide(FACE_ACTIONS, actions);

useShortcuts({ "Mod+W": { run: () => tabs.current && tabs.close(tabs.current.path), when: () => !!tabs.current } });
</script>

<template>
  <section class="code" aria-label="Code" data-region="code">
    <CodeFiles v-if="branches.view" :key="branches.opened.path" class="files" />
    <div class="open">
      <CodeTabs v-model:actions="actions" />
      <CodeDisk v-if="tabs.shown?.kind === 'file'" :blame="tabs.shown.blame" :path="tabs.shown.path" />
      <CodeDiff v-else-if="tabs.shown" :key="JSON.stringify(tabs.shown.ask)" :shown="tabs.shown" />
      <p v-else-if="branches.view" class="state-pane">Pick a file to open it here</p>
    </div>
  </section>
</template>

<style scoped>
.code {
  @apply absolute inset-0 flex;
}

.files {
  @apply w-68 flex-none border-r border-r-line;
}

.open {
  @apply flex min-w-0 flex-1 flex-col;
}
</style>

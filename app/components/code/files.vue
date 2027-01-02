<script lang="ts" setup>
const { branches, place, tabs } = $code();
const { marksAt, source } = useCodeTree();

const root = computed(() => branches.opened.root);
const selected = computed(() => tabs.current && `${root.value}/${tabs.current.path}`);

const open = (path: string, isLoose = true): void => {
  const [mark] = marksAt({ path });
  const { agent, from, version = { kind: "disk" as const } } = mark ?? {};
  tabs.open({ isLoose, path: path.slice(root.value.length + 1), version, ...filled({ agent, from }) });
};
</script>

<template>
  <aside class="files" aria-label="Files">
    <header class="head window-head">
      <CodeFolder v-if="place.folders.length > 1 || branches.opened.path !== place.folder" />
      <h1 v-else class="title">Files</h1>
      <CodeFind @pick="open" />
    </header>
    <FileTree
      class="tree"
      reveals
      :selected="selected"
      :source="source"
      @keep="open($event, false)"
      @select="open($event)"
    >
      <template #trailing="{ entry }">
        <CodeMark v-for="mark in marksAt(entry)" :key="mark.path" :mark="mark" />
      </template>
    </FileTree>
  </aside>
</template>

<style scoped>
.files {
  @apply flex min-h-0 flex-col;
}

.head {
  @apply flex h-12 flex-none items-center justify-between gap-2 pr-2.5 pl-2;
}

.title {
  @apply m-0 pl-2 ink-text-body-strong text-ink;
}

.tree {
  @apply min-h-0 flex-1 scrollbar-none overflow-y-auto px-2 pb-4;
}
</style>

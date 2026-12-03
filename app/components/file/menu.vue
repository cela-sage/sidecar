<script lang="ts" setup>
const copy = useCopy();
const links = useLinks();
const fileMenu = $fileMenu();
const menu = useTemplateRef<{ openAt: (x: number, y: number) => void; close: () => void }>("menu");
const path = ref<string>();

const act = (close: () => void, run: (at: string) => unknown): void => {
  const at = path.value;
  close();
  if (at) void run(at);
};

watch(
  () => fileMenu.asked,
  (asked) => {
    if (!asked) return;
    path.value = asked.path;
    menu.value?.openAt(asked.x, asked.y);
  },
);
</script>

<template>
  <ContextMenu ref="menu" data-region="file-menu" label="File" width="w-68">
    <template #default="{ close }">
      <div v-if="path" class="head">
        <span class="title">{{ basename(path) }}</span>
        <span class="where mono-meta">{{ homePath(path) }}</span>
      </div>
      <MenuRow @click="act(close, (at) => links.open(at))">Open</MenuRow>
      <MenuRow @click="act(close, (at) => copy(at, 'Copied the path'))">Copy path</MenuRow>
      <MenuRow @click="act(close, (at) => copy(basename(at), 'Copied the filename'))">Copy filename</MenuRow>
    </template>
  </ContextMenu>
</template>

<style scoped>
.head {
  @apply flex min-w-0 flex-col gap-1 px-2 pt-2 pb-2;
}

.title {
  @apply truncate ink-text-caption font-medium text-ink;
}

.where {
  @apply truncate text-ink-secondary normal-case;
}
</style>

<script lang="ts" setup>
import { MenuItem, MenuList, TextField } from "@cela/design";
import type { CodeAuthor } from "~/types/code";

const { branches, filter, log, tabs } = $code();

const pathName = computed(() => filter.path && basename(filter.path.replace(/\/$/, "")));

// What is open and each folder it is in, which is what a person most often asks the history of.
const near = computed(() => {
  const { path: folder, root } = branches.mine;
  const open = tabs.current && `${root}/${tabs.current.path}`;
  if (!open?.startsWith(`${folder}/`)) return [];
  const path = open.slice(folder.length + 1);
  const folders = [...path.matchAll(/\//g)].map(({ index }) => path.slice(0, index + 1));
  return [path, ...folders.toReversed()];
});

const pickAuthor = (close: () => void, author?: CodeAuthor): void => {
  filter.author = author;
  close();
};

const pickPath = (close: () => void, path?: string): void => {
  filter.path = path;
  close();
};
</script>

<template>
  <div class="filters">
    <TextField
      v-model="filter.text"
      aria-label="Find a commit by its words or its hash"
      class="text"
      icon="search"
      placeholder="Text or hash"
      type="search"
    />
    <GitLogFilter v-slot="{ close }" :model-value="filter.author?.name" name="Author">
      <MenuList class="people" label="Author">
        <MenuItem :checked="!filter.author" radio @click="pickAuthor(close)">Anyone</MenuItem>
        <MenuItem
          v-for="one in log.people"
          :key="one.maker?.key ?? one.name"
          :checked="filter.author?.name === one.name && filter.author.maker?.key === one.maker?.key"
          radio
          @click="pickAuthor(close, one)"
        >
          {{ one.name }}
          <template v-if="one.maker" #end><CodeFace :agent="one.maker" /></template>
        </MenuItem>
      </MenuList>
    </GitLogFilter>
    <GitLogFilter v-slot="{ close }" :model-value="pathName" name="Path" :width="88">
      <CodePaths has-folders label="A file or a folder" :near="near" @pick="pickPath(close, $event)">
        <template v-if="filter.path" #first>
          <MenuItem @click="pickPath(close)">Any file</MenuItem>
        </template>
      </CodePaths>
    </GitLogFilter>
  </div>
</template>

<style scoped>
.filters {
  @apply flex h-12 flex-none items-center gap-2 px-3;
}

.text {
  @apply max-w-64 min-w-0 flex-1;
}

.people {
  @apply max-h-60 overflow-y-auto;
}
</style>

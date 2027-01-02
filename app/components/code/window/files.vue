<script lang="ts" setup>
import type { CodeFile } from "~~/shared/types/code";
import type { TreeEntry } from "~~/shared/types/file";
import type { GitBox } from "~~/shared/types/git/change";

const { canLeave = false } = defineProps<{ canLeave?: boolean }>();

const { branches, picked, tabs, ticks } = $code();

const root = computed(() => branches.view?.root ?? "/");
const absolute = (path: string): string => `${root.value}/${path}`;
const byPath = computed(() => new Map(picked.files.map((one) => [absolute(one.path), one])));
const tree = usePathsTree(() => [...byPath.value.keys()], root);
const selected = computed(() => tabs.current && absolute(tabs.current.path));

const fileOf = (entry: TreeEntry): CodeFile | undefined => byPath.value.get(entry.path);

const under = (entry: TreeEntry): CodeFile[] =>
  picked.files.filter(({ path }) => absolute(path) === entry.path || absolute(path).startsWith(`${entry.path}/`));

const boxOf = (entry: TreeEntry): GitBox =>
  GitBoxes.ofAll(under(entry).map(({ path }) => ({ box: ticks.boxOf(path) })));

const toggle = (entry: TreeEntry): void =>
  ticks.tickFiles(
    under(entry).map((one) => one.path),
    boxOf(entry) !== "on",
  );

const open = (path: string, isLoose = true): void => {
  const file = byPath.value.get(path);
  if (file) picked.openFile(file, isLoose);
};
</script>

<template>
  <FileTree is-open-by-default :selected="selected" :source="tree" @keep="open($event, false)" @select="open($event)">
    <template v-if="canLeave" #leading="{ entry }">
      <GitBox
        :state="boxOf(entry)"
        :tip="`Commit this ${entry.kind === 'dir' ? 'folder' : 'file'}`"
        @toggle="toggle(entry)"
      />
    </template>
    <template #trailing="{ entry }">
      <CodeChurn v-if="fileOf(entry)" :file="fileOf(entry)" />
    </template>
  </FileTree>
</template>

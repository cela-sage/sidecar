<script lang="ts" setup>
import type { CodeFile } from "~~/shared/types/code";
import type { TreeEntry } from "~~/shared/types/file";
import type { GitBox } from "~~/shared/types/git/change";

const { canLeave = false } = defineProps<{ canLeave?: boolean }>();

const { act, branches, picked, tabs } = $code();

const root = computed(() => branches.view?.root ?? "/");
const absolute = (path: string): string => `${root.value}/${path}`;
const byPath = computed(() => new Map(picked.files.map((one) => [absolute(one.path), one])));
const tree = usePathsTree(() => [...byPath.value.keys()], root);
const selected = computed(() => tabs.current && absolute(tabs.current.path));
const hasBoxes = computed(() => canLeave && picked.files.length > 1);

const fileOf = (entry: TreeEntry): CodeFile | undefined => byPath.value.get(entry.path);

const under = (entry: TreeEntry): CodeFile[] =>
  picked.files.filter(({ path }) => absolute(path) === entry.path || absolute(path).startsWith(`${entry.path}/`));

const boxOf = (entry: TreeEntry): GitBox =>
  GitBoxes.ofAll(under(entry).map(({ path }) => ({ box: act.without.has(path) ? "off" : "on" })));

const toggle = (entry: TreeEntry): void => {
  const isOn = boxOf(entry) === "on";
  for (const { path } of under(entry)) if (act.without.has(path) !== isOn) act.toggle(path);
};

const open = (path: string, isLoose = true): void => {
  const file = byPath.value.get(path);
  if (file) picked.openFile(file, isLoose);
};
</script>

<template>
  <FileTree is-open-by-default :selected="selected" :source="tree" @keep="open($event, false)" @select="open($event)">
    <template v-if="hasBoxes" #leading="{ entry }">
      <GitBox
        :state="boxOf(entry)"
        :tip="`Commit this ${entry.kind === 'dir' ? 'folder' : 'file'}`"
        @toggle="toggle(entry)"
      />
    </template>
    <template #trailing="{ entry }">
      <span v-if="fileOf(entry)" class="churn">
        <span v-if="fileOf(entry)?.added" class="added">+{{ fileOf(entry)?.added }}</span>
        <span v-if="fileOf(entry)?.removed" class="removed">−{{ fileOf(entry)?.removed }}</span>
      </span>
    </template>
  </FileTree>
</template>

<style scoped>
.churn {
  @apply inline-flex flex-none gap-1.5 ink-text-small tabular-nums;
}

.added {
  @apply text-success;
}

.removed {
  @apply text-danger;
}
</style>

<script lang="ts" setup>
import { Icon, IconButton, Tooltip } from "@cela/design";
import type { GitBox, GitChange, GitScope, GitWorkChange } from "~~/shared/types/git/change";
import type { TreeEntry } from "~~/shared/types/file";

const {
  files,
  isInert = false,
  root,
  scope,
} = defineProps<{ files: GitChange[]; isInert?: boolean; root: string; scope: GitScope }>();

const list = $gitList();
const rollback = $gitRollback();
const stage = $gitStage();

const absolute = (path: string): string => `${root}/${path}`;
const byPath = computed(() => new Map(files.map((one) => [absolute(one.path), one])));
const tree = usePathsTree(() => [...byPath.value.keys()]);
const selected = computed(() => (!isInert && list.current?.scope === scope ? absolute(list.current.path) : undefined));
const isWork = computed(() => scope === "work");

const isWorkRow = (one: GitChange | undefined): one is GitWorkChange => !!one && "box" in one;
const changeOf = (entry: TreeEntry): GitChange | undefined => byPath.value.get(entry.path);
const toneOf = (entry: TreeEntry): string | undefined => {
  const change = changeOf(entry);
  return change && GitKinds.TONE[change.kind];
};

const rowsUnder = (entry: TreeEntry): GitWorkChange[] =>
  files.filter(isWorkRow).filter((one) => absolute(one.path).startsWith(`${entry.path}/`));

const boxOf = (entry: TreeEntry): GitBox => {
  const own = changeOf(entry);
  if (isWorkRow(own)) return own.box;
  return GitBoxes.ofAll(rowsUnder(entry));
};

const toggle = (entry: TreeEntry): void => {
  const own = changeOf(entry);
  if (isWorkRow(own)) void stage.toggleFile(own);
  else void stage.toggleFiles(rowsUnder(entry), boxOf(entry));
};

const pick = (path: string): void => {
  if (isInert) return;
  const change = byPath.value.get(path);
  if (change) list.pick(change.path, scope);
};

const roll = (entry: TreeEntry): void => {
  const change = changeOf(entry);
  if (change) rollback.pressRow(change);
};
</script>

<template>
  <FileTree
    :key="scope"
    has-guides
    is-open-by-default
    :selected="selected"
    :source="tree"
    :tone-of="toneOf"
    @select="pick"
  >
    <template v-if="isWork" #leading="{ entry }">
      <GitBox
        :state="boxOf(entry)"
        :tip="`Include this ${entry.kind === 'dir' ? 'folder' : 'file'} · space`"
        @toggle="toggle(entry)"
      />
    </template>
    <template #trailing="{ entry }">
      <template v-if="changeOf(entry)">
        <Tooltip v-if="changeOf(entry)?.from" :label="`Renamed from ${changeOf(entry)?.from}`">
          <span class="from mono-meta"
            ><Icon name="arrowLeft" :size="12" />{{ basename(changeOf(entry)?.from ?? "") }}</span
          >
        </Tooltip>
        <Tooltip :label="GitKinds.WORD[changeOf(entry)?.kind ?? 'M']">
          <span class="kind" :data-kind="changeOf(entry)?.kind">{{ changeOf(entry)?.kind }}</span>
        </Tooltip>
      </template>
    </template>
    <template v-if="isWork" #actions="{ entry }">
      <Tooltip v-if="entry.kind === 'file'" label="Roll back this file · ⌥⌘Z">
        <IconButton label="Roll back this file" icon="undo" size="sm" @click="roll(entry)" />
      </Tooltip>
    </template>
  </FileTree>
</template>

<style scoped>
.from {
  @apply inline-flex flex-none items-center gap-0.5 text-ink-secondary normal-case;
}

.kind {
  @apply w-3 flex-none text-center ink-text-meta-strong;
}

.kind[data-kind="A"] {
  @apply text-success;
}

.kind[data-kind="M"],
.kind[data-kind="R"] {
  @apply text-ink-secondary;
}

.kind[data-kind="D"] {
  @apply text-ink-tertiary;
}

.kind[data-kind="U"] {
  @apply text-ink-secondary;
}
</style>

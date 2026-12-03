<script lang="ts" setup>
import { Undo2 } from "@lucide/vue";
import type { GitBox, GitChange, GitScope, GitWorkChange } from "~~/shared/types/git";
import type { TreeEntry } from "~~/shared/types/tree";

const {
  files,
  isInert = false,
  root,
  scope,
} = defineProps<{ files: GitChange[]; isInert?: boolean; root: string; scope: GitScope }>();

const git = $git();

const absolute = (path: string): string => `${root}/${path}`;
const byPath = computed(() => new Map(files.map((one) => [absolute(one.path), one])));
const tree = usePathsTree(() => [...byPath.value.keys()]);
const selected = computed(() => (!isInert && git.current?.scope === scope ? absolute(git.current.path) : undefined));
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
  if (isWorkRow(own)) void git.toggleFile(own);
  else void git.toggleFiles(rowsUnder(entry), boxOf(entry));
};

const pick = (path: string): void => {
  if (isInert) return;
  const change = byPath.value.get(path);
  if (change) git.pickRow(change, scope);
};

const roll = (entry: TreeEntry): void => {
  const change = changeOf(entry);
  if (change) git.rollRow(change);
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
      <ReviewGitBox
        :state="boxOf(entry)"
        :tip="`Include this ${entry.kind === 'dir' ? 'folder' : 'file'} · space`"
        @toggle="toggle(entry)"
      />
    </template>
    <template #trailing="{ entry }">
      <template v-if="changeOf(entry)">
        <span v-if="changeOf(entry)?.from" class="from mono-meta" :data-tip="`Renamed from ${changeOf(entry)?.from}`">
          ← {{ basename(changeOf(entry)?.from ?? "") }}
        </span>
        <span class="kind" :data-kind="changeOf(entry)?.kind" :data-tip="GitKinds.WORD[changeOf(entry)?.kind ?? 'M']">{{
          changeOf(entry)?.kind
        }}</span>
      </template>
    </template>
    <template v-if="isWork" #actions="{ entry }">
      <UiIconButton
        v-if="entry.kind === 'file'"
        aria-label="Roll back this file"
        data-tip="Roll back this file · ⌥⌘Z"
        :icon="Undo2"
        icon-size="xs"
        size="xs"
        @click="roll(entry)"
      />
    </template>
  </FileTree>
</template>

<style scoped>
.from {
  @apply flex-none text-ink-secondary normal-case;
}

.kind {
  @apply w-3 flex-none text-center ink-text-meta font-mono font-medium;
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

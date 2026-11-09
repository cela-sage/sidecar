<script lang="ts" setup>
import type { GitChange } from "~~/shared/types/git";
import type { TreeEntry } from "~~/shared/types/tree";
import type { GitFilesGroup } from "~/stores/git";

const { group, root } = defineProps<{ group: GitFilesGroup; root: string }>();

const git = $git();

const absolute = (path: string): string => `${root}/${path}`;
const byPath = computed(() => new Map(group.files.map((one) => [absolute(one.path), one])));
const tree = usePathsTree(() => [...byPath.value.keys()]);
const selected = computed(() => (git.current?.scope === group.scope ? absolute(git.current.path) : undefined));

const changeOf = (entry: TreeEntry): GitChange | undefined => byPath.value.get(entry.path);
const toneOf = (entry: TreeEntry): string | undefined => {
  const change = changeOf(entry);
  return change && GitKinds.TONE[change.kind];
};

const pick = (path: string): void => {
  const change = byPath.value.get(path);
  if (change) git.picked = { from: change.from, path: change.path, scope: group.scope };
};
</script>

<template>
  <FileTree
    :key="group.scope"
    has-guides
    is-open-by-default
    :selected="selected"
    :source="tree"
    :tone-of="toneOf"
    @select="pick"
  >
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
  </FileTree>
</template>

<style scoped>
.from {
  @apply flex-none text-muted normal-case;
}

.kind {
  @apply w-3 flex-none text-center typo-mono-micro font-mono font-semibold;
}

.kind[data-kind="A"] {
  @apply text-success;
}

.kind[data-kind="M"],
.kind[data-kind="R"] {
  @apply text-info;
}

.kind[data-kind="D"] {
  @apply text-subtle;
}

.kind[data-kind="U"] {
  @apply text-muted;
}
</style>

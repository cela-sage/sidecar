<script lang="ts" setup>
import { Chip, Tooltip } from "@cela/design";
import type { GitRepo } from "~~/shared/types/git/repo";
import type { GitChip } from "~/stores/git/repo";

const { repo } = defineProps<{ repo: GitRepo }>();

const git = $git();
const branches = $gitBranches();
const trees = $gitTrees();

const chips = computed<{ count?: number; label: string; tip: string; value: GitChip }[]>(() => {
  const { against } = repo;
  const { compare } = branches;
  return [
    { count: repo.work.length, label: "Working tree", tip: "The working tree against HEAD", value: "work" },
    ...(against
      ? [
          {
            count: against.total,
            label: against.label,
            tip: "Each commit and file since the merge base",
            value: "against" as const,
          },
        ]
      : []),
    { label: "Log", tip: "The commits and their graph · 3", value: "log" },
    {
      count: trees.rows.length || repo.treeCount,
      label: "Worktrees",
      tip: "Every worktree of this repo · 4",
      value: "worktrees",
    },
    ...(compare
      ? [
          {
            count: compare.total,
            label: compare.label,
            tip: "Two branches, commits and files · esc closes it",
            value: "compare" as const,
          },
        ]
      : []),
  ];
});
</script>

<template>
  <div class="chips">
    <Tooltip v-for="one in chips" :key="one.value" :label="one.tip">
      <Chip :count="one.count" :pressed="git.chip === one.value" @click="git.chip = one.value">
        {{ one.label }}
      </Chip>
    </Tooltip>
  </div>
</template>

<style scoped>
.chips {
  @apply flex flex-none flex-wrap items-center gap-1.5 px-3.5 pt-2 pb-0.5;
}
</style>

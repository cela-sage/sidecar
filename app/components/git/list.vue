<script lang="ts" setup>
import { Chip, Disclosure, Fold, Icon, Tooltip } from "@cela/design";
import type { GitRepo } from "~~/shared/types/git/repo";
import type { GitGroup } from "~/stores/git/list";

const { repo } = defineProps<{ repo: GitRepo }>();

const { branches, list, log, stage, tab, trees } = $git();
const closed = ref(new Set<string>());

const countOf = (group: GitGroup): number => (group.kind === "commits" ? group.total : group.files.length);

const toggle = (id: string): void => {
  const next = new Set(closed.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  closed.value = next;
};

const allBox = computed(() => GitBoxes.ofAll(repo.work));

const empty = computed(() => {
  if (tab.chip === "work") return "The working tree matches HEAD";
  if (tab.chip === "log") return "Pick a commit to see its files";
  return `Nothing ahead of ${repo.against?.label.replace("Against ", "") ?? "it"}`;
});

const listScope = computed(() => {
  if (tab.chip === "compare") return branches.compare?.scope;
  return tab.chip === "against" && repo.against?.total ? repo.against.scope : undefined;
});

const treeGroups = computed(() => {
  const detail = trees.detail;
  return detail
    ? [
        { count: detail.total, id: "tree-commits", label: "Commits not on main" },
        { count: detail.changes.length, id: "tree-changes", label: "Changes" },
      ]
    : [];
});
</script>

<template>
  <div class="scroll" data-region="review-git-list">
    <template v-if="tab.chip === 'work' && repo.work.length">
      <section class="group">
        <div class="group-head" :aria-expanded="!closed.has('work')" role="button" @click="toggle('work')">
          <Icon class="chevron" name="chevronRight" :size="12" />
          <GitBox :state="allBox" tip="Include every change · A" @toggle="stage.toggleFiles(repo.work, allBox)" />
          <span class="label">Changes</span>
          <span class="count ink-text-caption">{{ repo.work.length }}</span>
          <span v-if="tab.stagedCount" class="sub ink-text-caption">· {{ tab.stagedCount }} staged</span>
          <span class="spacer" />
          <Tooltip label="Group the changes by the turn that made them">
            <Chip :pressed="stage.isByTurn" @click.stop="stage.setByTurn(!stage.isByTurn)">By turn</Chip>
          </Tooltip>
        </div>
        <Fold :open="!closed.has('work')">
          <GitTurns v-if="stage.isByTurn" />
          <GitFiles v-else :files="repo.work" :root="repo.root" scope="work" />
        </Fold>
      </section>
    </template>
    <template v-else-if="tab.chip === 'worktrees'">
      <Disclosure
        v-for="group in treeGroups"
        :key="group.id"
        class="group"
        :count="group.count"
        :label="group.label"
        :open="!closed.has(group.id)"
        @update:open="toggle(group.id)"
      >
        <template v-if="trees.detail">
          <GitCommits v-if="group.id === 'tree-commits'" :commits="trees.detail.commits" />
          <GitFiles v-else is-inert :files="trees.detail.changes" :root="trees.detail.path" scope="against" />
        </template>
      </Disclosure>
    </template>
    <template v-else>
      <GitCard v-if="tab.chip === 'log' && log.card" :card="log.card" />
      <p v-if="listScope" class="scope ink-text-caption">{{ listScope }}</p>
      <p v-if="!list.groups.length" class="state-list">{{ empty }}</p>
      <Disclosure
        v-for="group in list.groups"
        :key="group.id"
        class="group"
        :count="countOf(group)"
        :label="group.label"
        :open="!closed.has(group.id)"
        @update:open="toggle(group.id)"
      >
        <GitCommits v-if="group.kind === 'commits'" :commits="group.commits" />
        <GitFiles v-else :files="group.files" :root="repo.root" :scope="group.scope" />
      </Disclosure>
    </template>
  </div>
</template>

<style scoped>
.scroll {
  @apply min-h-0 flex-1 overflow-auto px-2 pt-1.5 pb-2;
}

.scope {
  @apply m-0 truncate px-1.5 pt-0.5 pb-1.5 text-ink-secondary;
}

.group {
  @apply mb-1 flex flex-col;
}

.group-head {
  @apply flex min-h-6.5 cursor-pointer items-center gap-1.25 rounded-md py-0 pr-2 pl-1.5 text-left;
}

@media (hover: hover) and (pointer: fine) {
  .group-head:hover {
    @apply bg-surface-raised;
  }
}

.chevron {
  @apply w-3.5 flex-none text-ink-tertiary transition-transform duration-quick ease-out;
}

.group-head[aria-expanded="true"] .chevron {
  @apply rotate-90;
}

.label {
  @apply ink-text-caption-strong;
}

.count {
  @apply text-ink-secondary;
}

.sub {
  @apply flex-none text-ink-tertiary;
}

.spacer {
  @apply flex-1;
}
</style>

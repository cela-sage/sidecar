<script lang="ts" setup>
import { Chip, Icon, Tooltip } from "@cela/design";
import type { GitRepo } from "~~/shared/types/git";
import type { GitGroup } from "~/stores/git";

const { repo } = defineProps<{ repo: GitRepo }>();

const git = $git();
const log = $gitLog();
const branches = $gitBranches();
const trees = $gitTrees();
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
  if (git.chip === "work") return "The working tree matches HEAD.";
  if (git.chip === "log") return "Pick a commit to see its files.";
  return `Nothing ahead of ${repo.against?.label.replace("Against ", "") ?? "it"}.`;
});

const whenOf = (at: number): string => relativeAge(new Date(at).toISOString());

const listScope = computed(() => {
  if (git.chip === "compare") return branches.compare?.scope;
  return git.chip === "against" && repo.against?.total ? repo.against.scope : undefined;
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
    <template v-if="git.chip === 'work' && repo.work.length">
      <section class="group">
        <div class="group-head" :aria-expanded="!closed.has('work')" role="button" @click="toggle('work')">
          <Icon class="chevron" :name="closed.has('work') ? 'chevronRight' : 'chevronDown'" :size="12" />
          <ReviewGitBox :state="allBox" tip="Include every change · A" @toggle="git.toggleFiles(repo.work, allBox)" />
          <span class="label">Changes</span>
          <span class="count mono-meta">{{ repo.work.length }}</span>
          <span v-if="git.stagedCount" class="sub mono-meta">· {{ git.stagedCount }} staged</span>
          <span class="spacer" />
          <Tooltip label="Group the changes by the turn that made them">
            <Chip :pressed="git.isByTurn" @click.stop="git.setByTurn(!git.isByTurn)"> By turn </Chip>
          </Tooltip>
        </div>
        <template v-if="!closed.has('work')">
          <ReviewGitTurns v-if="git.isByTurn" />
          <ReviewGitFiles v-else :files="repo.work" :root="repo.root" scope="work" />
        </template>
      </section>
    </template>
    <template v-else-if="git.chip === 'worktrees'">
      <section v-for="group in treeGroups" :key="group.id" class="group">
        <button
          class="group-head plain-button focusable"
          type="button"
          :aria-expanded="!closed.has(group.id)"
          @click="toggle(group.id)"
        >
          <Icon class="chevron" :name="closed.has(group.id) ? 'chevronRight' : 'chevronDown'" :size="12" />
          <span class="label">{{ group.label }}</span>
          <span class="count mono-meta">{{ group.count }}</span>
        </button>
        <template v-if="!closed.has(group.id) && trees.detail">
          <ul v-if="group.id === 'tree-commits'" class="commits">
            <li v-for="commit in trees.detail.commits" :key="commit.sha" class="commit">
              <span class="sha mono-meta">{{ commit.sha }}</span>
              <span class="subject" :title="commit.subject">{{ commit.subject }}</span>
              <span class="when mono-meta">{{ whenOf(commit.at) }}</span>
            </li>
          </ul>
          <ReviewGitFiles v-else is-inert :files="trees.detail.changes" :root="trees.detail.path" scope="against" />
        </template>
      </section>
    </template>
    <template v-else>
      <ReviewGitCard v-if="git.chip === 'log' && log.card" :card="log.card" />
      <p v-if="listScope" class="scope mono-meta">{{ listScope }}</p>
      <p v-if="!git.groups.length" data-state="message" class="empty">{{ empty }}</p>
      <section v-for="group in git.groups" :key="group.id" class="group">
        <button
          class="group-head plain-button focusable"
          type="button"
          :aria-expanded="!closed.has(group.id)"
          @click="toggle(group.id)"
        >
          <Icon class="chevron" :name="closed.has(group.id) ? 'chevronRight' : 'chevronDown'" :size="12" />
          <span class="label">{{ group.label }}</span>
          <span class="count mono-meta">{{ countOf(group) }}</span>
        </button>
        <template v-if="!closed.has(group.id)">
          <ul v-if="group.kind === 'commits'" class="commits">
            <li v-for="commit in group.commits" :key="commit.sha" class="commit">
              <span class="sha mono-meta">{{ commit.sha }}</span>
              <span class="subject" :title="commit.subject">{{ commit.subject }}</span>
              <span class="when mono-meta">{{ whenOf(commit.at) }}</span>
            </li>
          </ul>
          <ReviewGitFiles v-else :files="group.files" :root="repo.root" :scope="group.scope" />
        </template>
      </section>
    </template>
  </div>
</template>

<style scoped>
[data-state="message"] {
  @apply m-0 ink-text-body text-ink-secondary;
}

[data-state="message"][data-loading="true"] {
  @apply breathe;
}

[data-state="error"] {
  @apply m-0 ink-text-caption text-danger;
}

.scroll {
  @apply min-h-0 flex-1 overflow-auto px-2 pt-1.5 pb-2;
}

.scope {
  @apply m-0 truncate px-1.5 pt-0.5 pb-1.5 text-ink-secondary normal-case;
}

.empty {
  @apply p-2;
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
  @apply w-3.5 flex-none text-ink-tertiary;
}

.label {
  @apply ink-text-caption font-medium;
}

.count {
  @apply text-ink-secondary normal-case;
}

.sub {
  @apply flex-none text-ink-tertiary normal-case;
}

.spacer {
  @apply flex-1;
}

.commits {
  @apply m-0 list-none p-0;
}

.commit {
  @apply flex min-h-6.5 items-center gap-2 py-0 pr-2 pl-6.25;
}

.sha {
  @apply flex-none text-ink-secondary normal-case;
}

.subject {
  @apply min-w-0 flex-1 truncate ink-text-body;
}

.when {
  @apply flex-none text-ink-tertiary normal-case;
}
</style>

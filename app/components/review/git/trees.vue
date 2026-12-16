<script lang="ts" setup>
import { CutText, Icon, Tooltip } from "@cela/design";
import type { GitTreeRow } from "~~/shared/types/git";

const git = $git();
const trees = $gitTrees();

const isArmed = (row: GitTreeRow): boolean => git.held?.id === row.path;
const removeLabel = (row: GitTreeRow): string => (isArmed(row) ? "Remove? Press again" : "Remove");
const removeTip = (row: GitTreeRow): string =>
  isArmed(row) ? "Press again to remove · esc cancels" : (row.removal?.tip ?? "");
const isOnly = computed(() => trees.rows.length === 1);
</script>

<template>
  <div class="trees" role="table" aria-label="Worktrees of this repo" data-region="review-git-trees">
    <div class="row head mono-meta" role="row">
      <span>worktree</span><span>branch</span><span>conversation</span><span>state</span><span />
    </div>
    <div
      v-for="row in trees.rows"
      :key="row.path"
      class="row"
      role="row"
      :data-on="row.path === trees.selected"
      @click="trees.pick(row.path)"
    >
      <span class="stack">
        <Tooltip :label="row.path"
          ><span class="path">{{ row.shown }}</span></Tooltip
        >
        <span class="sub">{{ row.sub }}</span>
      </span>
      <CutText class="branch" :text="row.branch" />
      <span class="who">
        <template v-if="row.person">
          <OrgAgentIcon
            v-if="typeof row.person.icon === 'number'"
            :icon="row.person.icon"
            :name="row.person.name"
            :presence="row.person.isOnline ? 'online' : 'offline'"
            :role="row.person.role"
            :size="20"
          />
          <span class="name">{{ row.person.name ?? row.person.key }}</span>
        </template>
        <span v-else class="sub">none</span>
      </span>
      <span class="stack">
        <span class="state" :data-landed="row.isLanded">
          <Icon v-if="row.isLanded" name="check" :size="12" />{{ row.state }}
        </span>
        <span class="changes mono-meta">{{ row.changes }}</span>
      </span>
      <span class="end">
        <Tooltip v-if="row.removal" :label="removeTip(row)">
          <button
            class="remove focusable"
            type="button"
            :data-armed="isArmed(row)"
            :data-can="row.removal.canRemove"
            @click.stop="trees.press(row)"
          >
            {{ removeLabel(row) }}
          </button>
        </Tooltip>
      </span>
    </div>
    <p v-if="isOnly" class="note">
      This repo has only its own checkout. Claude cuts a worktree from it when a conversation works apart.
    </p>
  </div>
</template>

<style scoped>
.trees {
  @apply min-h-0 flex-1 overflow-auto px-2 pt-2;
}

.row {
  @apply grid min-h-10 cursor-pointer items-center gap-x-2.5 rounded-md px-2;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 150px 120px 132px;
}

.row.head {
  @apply min-h-6.5 cursor-default text-ink-tertiary lowercase;
}

@media (hover: hover) and (pointer: fine) {
  .row:not(.head):hover {
    @apply bg-surface-raised;
  }
}

.row[data-on="true"] {
  @apply bg-surface-raised;
}

.stack {
  @apply flex min-w-0 flex-col gap-px;
}

.path {
  @apply truncate ink-text-caption font-mono font-medium;
}

.sub {
  @apply ink-text-caption text-ink-secondary;
}

.branch {
  @apply min-w-0 truncate ink-text-caption font-mono;
}

.who {
  @apply flex min-w-0 items-center gap-1.75;
}

.name {
  @apply min-w-0 truncate ink-text-body;
}

.state {
  @apply inline-flex items-center gap-1 ink-text-caption text-ink-secondary;
}

.state[data-landed="true"] {
  @apply text-ink;
}

.changes {
  @apply text-ink-secondary normal-case;
}

.end {
  @apply flex justify-end;
}

.remove {
  @apply cursor-pointer rounded-full border border-line-strong bg-surface px-2.5 py-0.75 ink-text-caption font-medium whitespace-nowrap text-ink opacity-50;
}

.remove[data-can="true"] {
  @apply opacity-100;
}

.remove[data-armed="true"] {
  @apply border-ink bg-invert text-canvas;
}

.note {
  @apply m-0 px-2 py-3.5 ink-text-body text-pretty text-ink-secondary;
}
</style>

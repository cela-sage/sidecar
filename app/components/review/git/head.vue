<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { GitRepo } from "~~/shared/types/git";

const { repo } = defineProps<{ repo: GitRepo }>();

const branches = $gitBranches();
</script>

<template>
  <div class="head" data-region="review-git-head">
    <div class="line">
      <Tooltip label="Branches · B">
        <button
          class="name plain-button focusable"
          type="button"
          aria-haspopup="menu"
          data-branch-toggle
          :aria-expanded="branches.isOpen"
          @click="branches.toggle()"
        >
          <Icon class="mark" :name="repo.isDetached ? 'circleDot' : 'gitBranch'" :size="14" />
          <span class="branch" :title="repo.label">{{ repo.label }}</span>
          <Icon class="mark" name="chevronDown" :size="12" />
        </button>
      </Tooltip>
      <span class="spacer" />
      <Tooltip v-if="repo.isDiverged" label="Both sides moved, so a fast-forward can't work either way">
        <span class="diverged"> diverged </span>
      </Tooltip>
      <Tooltip v-if="repo.ahead" :label="repo.aheadTip ?? ''" :open="repo.aheadTip ? undefined : false">
        <span class="ahead">{{ repo.ahead }}</span>
      </Tooltip>
      <Tooltip v-if="repo.hasUpdate" label="Fetch, then fast-forward · U">
        <button class="update focusable" type="button" @click="branches.update()">Update</button>
      </Tooltip>
    </div>
    <div v-for="fact in repo.facts" :key="fact.k" class="fact">
      <span class="k mono-meta">{{ fact.k }}</span>
      <span class="v" :data-muted="!!fact.isMuted" :title="fact.v">{{ fact.v }}</span>
    </div>
    <ReviewGitBranches v-if="branches.isOpen" :repo="repo" />
  </div>
</template>

<style scoped>
.head {
  @apply flex flex-none flex-col gap-1.25 border-b border-b-line px-3.5 py-2.5;
}

.name {
  @apply inline-flex min-w-0 cursor-pointer items-center gap-1.5;
}

.diverged {
  @apply flex-none rounded-full bg-surface-raised px-1.5 py-px ink-text-meta font-mono font-medium text-ink;
}

.update {
  @apply text-ink-content flex-none cursor-pointer rounded-full border border-line-strong bg-invert px-2 py-px ink-text-caption font-medium whitespace-nowrap;
}

.line {
  @apply flex min-w-0 items-center gap-1.5;
}

.mark {
  @apply flex-none text-ink-secondary;
}

.branch {
  @apply min-w-0 truncate ink-text-body-strong font-mono font-medium;
}

.spacer {
  @apply flex-1;
}

.ahead {
  @apply flex-none ink-text-caption font-mono text-ink tabular-nums;
}

.fact {
  @apply flex min-w-0 items-baseline gap-2;
}

.k {
  @apply w-14 flex-none text-ink-tertiary normal-case;
}

.v {
  @apply min-w-0 flex-1 truncate ink-text-caption font-mono text-ink;
}

.v[data-muted="true"] {
  @apply text-ink-secondary;
}
</style>

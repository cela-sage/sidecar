<script lang="ts" setup>
import { ChevronDown, CircleDot, GitBranch } from "@lucide/vue";
import type { GitRepo } from "~~/shared/types/git";

const { repo } = defineProps<{ repo: GitRepo }>();

const branches = $gitBranches();
</script>

<template>
  <div class="head" data-region="review-git-head">
    <div class="line">
      <button
        class="name plain-button focusable"
        type="button"
        aria-haspopup="menu"
        data-branch-toggle
        data-tip="Branches · B"
        :aria-expanded="branches.isOpen"
        @click="branches.toggle()"
      >
        <UiIcon class="mark" :icon="repo.isDetached ? CircleDot : GitBranch" size="sm" />
        <span class="branch" :title="repo.label">{{ repo.label }}</span>
        <UiIcon class="mark" :icon="ChevronDown" size="xs" />
      </button>
      <span class="spacer" />
      <span
        v-if="repo.isDiverged"
        class="diverged"
        data-tip="Both sides moved, so a fast-forward can't work either way"
      >
        diverged
      </span>
      <span v-if="repo.ahead" class="ahead" :data-tip="repo.aheadTip">{{ repo.ahead }}</span>
      <button
        v-if="repo.hasUpdate"
        v-press
        class="update focusable"
        type="button"
        data-tip="Fetch, then fast-forward · U"
        @click="branches.update()"
      >
        Update
      </button>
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
  @apply flex flex-none flex-col gap-1.25 border-b border-b-border px-3.5 py-2.5;
}

.name {
  @apply inline-flex min-w-0 cursor-pointer items-center gap-1.5;
}

.diverged {
  @apply flex-none rounded-full bg-sunken px-1.5 py-px typo-mono-micro font-mono font-semibold text-fg;
}

.update {
  @apply flex-none cursor-pointer rounded-full border border-primary bg-primary px-2 py-px typo-caption-strong whitespace-nowrap text-primary-content;
}

.line {
  @apply flex min-w-0 items-center gap-1.5;
}

.mark {
  @apply flex-none text-muted;
}

.branch {
  @apply min-w-0 truncate font-mono typo-body-strong font-bold;
}

.spacer {
  @apply flex-1;
}

.ahead {
  @apply flex-none font-mono typo-caption text-fg tabular-nums;
}

.fact {
  @apply flex min-w-0 items-baseline gap-2;
}

.k {
  @apply w-14 flex-none text-subtle normal-case;
}

.v {
  @apply min-w-0 flex-1 truncate font-mono typo-caption text-fg;
}

.v[data-muted="true"] {
  @apply text-muted;
}
</style>

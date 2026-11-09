<script lang="ts" setup>
import { CircleDot, GitBranch } from "@lucide/vue";
import type { GitRepo } from "~~/shared/types/git";

const { repo } = defineProps<{ repo: GitRepo }>();
</script>

<template>
  <div class="head" data-region="review-git-head">
    <div class="line">
      <UiIcon class="mark" :icon="repo.isDetached ? CircleDot : GitBranch" size="sm" />
      <span class="branch" :title="repo.label">{{ repo.label }}</span>
      <span class="spacer" />
      <span v-if="repo.ahead" class="ahead" :data-tip="repo.aheadTip">{{ repo.ahead }}</span>
    </div>
    <div v-for="fact in repo.facts" :key="fact.k" class="fact">
      <span class="k mono-meta">{{ fact.k }}</span>
      <span class="v" :data-muted="!!fact.isMuted" :title="fact.v">{{ fact.v }}</span>
    </div>
  </div>
</template>

<style scoped>
.head {
  @apply flex flex-none flex-col gap-1.25 border-b border-b-border px-3.5 py-2.5;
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

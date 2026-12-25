<script lang="ts" setup>
import { Button, Chip, CutText, Tooltip } from "@cela/design";
import type { GitRepo } from "~~/shared/types/git/repo";

const { repo } = defineProps<{ repo: GitRepo }>();

const { branches } = $git();
const line = useTemplateRef<HTMLElement>("line");
</script>

<template>
  <div class="head" data-region="review-git-head">
    <div ref="line" class="line">
      <Popover
        align="start"
        label="Branches"
        :open="branches.isOpen"
        placement="bottom"
        width="w-auto"
        @update:open="(open) => (open ? branches.open() : branches.close())"
      >
        <template #trigger>
          <Tooltip label="Branches · B">
            <Chip
              aria-haspopup="menu"
              :aria-expanded="branches.isOpen"
              caret
              class="name"
              :icon="repo.isDetached ? 'circleDot' : 'gitBranch'"
            >
              <CutText class="branch" :text="repo.label" />
            </Chip>
          </Tooltip>
        </template>
        <GitBranches :repo="repo" :width="line?.offsetWidth ?? 0" />
      </Popover>
      <span class="spacer" />
      <Tooltip v-if="repo.isDiverged" label="Both sides moved, so a fast-forward can't work either way">
        <span class="diverged">diverged</span>
      </Tooltip>
      <Tooltip v-if="repo.ahead" :label="repo.aheadTip ?? ''" :open="repo.aheadTip ? undefined : false">
        <span class="ahead">{{ repo.ahead }}</span>
      </Tooltip>
      <Tooltip v-if="repo.hasUpdate" label="Fetch, then fast-forward · U">
        <Button size="sm" variant="secondary" @click="branches.update()">Update</Button>
      </Tooltip>
    </div>
    <div v-for="fact in repo.facts" :key="fact.k" class="fact">
      <span class="k ink-text-caption">{{ fact.k }}</span>
      <CutText class="v" :data-muted="!!fact.isMuted" :text="fact.v" />
    </div>
  </div>
</template>

<style scoped>
.head {
  @apply flex flex-none flex-col gap-1.25 border-b border-b-line px-3.5 pt-[var(--corner-y,--spacing(2.5))] pb-2.5;
}

.line > :deep(.ink-popover__trigger),
.name {
  @apply min-w-0;
}

.diverged {
  @apply flex-none rounded-full bg-surface-raised px-1.5 py-px ink-text-meta-strong text-ink;
}

.line {
  @apply flex min-w-0 items-center gap-1.5 pr-(--list-room);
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
  @apply w-14 flex-none text-ink-tertiary;
}

.v {
  @apply min-w-0 flex-1 truncate ink-text-caption font-mono text-ink;
}

.v[data-muted="true"] {
  @apply text-ink-secondary;
}
</style>

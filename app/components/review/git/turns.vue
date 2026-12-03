<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { GitTurnFile } from "~~/shared/types/git";

const git = $git();

const isCurrent = (file: GitTurnFile): boolean => git.current?.path === file.path;
</script>

<template>
  <div class="turns" data-region="review-git-turns">
    <section v-for="group in git.turnGroups" :key="group.turn" class="turn">
      <div class="head">
        <ReviewGitBox
          :state="group.box"
          :tip="group.turn ? `Include all of turn ${group.turn} · space` : 'Include these · space'"
          @toggle="git.toggleTurn(group)"
        />
        <span class="label" :title="group.label">{{ group.label }}</span>
        <span class="count mono-meta">{{ group.files.length }}</span>
      </div>
      <button
        v-for="file in group.files"
        :key="`${group.turn}:${file.path}`"
        class="row plain-button focusable"
        type="button"
        :data-selected="isCurrent(file)"
        :data-tone="GitKinds.TONE[file.kind]"
        @click="git.pickRow(file, 'work')"
      >
        <ReviewGitBox :state="file.box" tip="Include this file · space" @toggle="git.toggleTurn(group, file)" />
        <Icon class="icon" name="file" :size="14" />
        <span class="name">{{ file.path }}</span>
        <Tooltip :label="GitKinds.WORD[file.kind]">
          <span class="kind" :data-kind="file.kind">{{ file.kind }}</span>
        </Tooltip>
      </button>
    </section>
  </div>
</template>

<style scoped>
.turns {
  @apply flex flex-col gap-1;
}

.head {
  @apply flex min-h-6.5 items-center gap-1.25 pr-2 pl-1.5;
}

.label {
  @apply min-w-0 truncate ink-text-caption font-medium;
}

.count {
  @apply flex-none text-ink-secondary normal-case;
}

.row {
  @apply flex min-h-6.5 w-full cursor-pointer items-center gap-1.25 rounded-md py-0 pr-2 pl-6 text-left ink-text-body text-ink;
}

.row[data-selected="true"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .row:not([data-selected="true"]):hover {
    @apply bg-surface-raised;
  }
}

.icon {
  @apply flex-none text-ink-tertiary;
}

.name {
  @apply min-w-0 flex-1 truncate font-mono;
}

.row[data-tone="added"] .name {
  @apply text-success;
}

.row[data-tone="modified"] .name {
  @apply text-ink-secondary;
}

.row[data-tone="deleted"] .name {
  @apply text-ink-tertiary line-through;
}

.row[data-tone="untracked"] .name {
  @apply text-ink-secondary;
}

.kind {
  @apply w-3 flex-none text-center ink-text-meta font-mono font-medium text-ink-secondary;
}
</style>

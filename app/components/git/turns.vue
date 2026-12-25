<script lang="ts" setup>
import { CutText, Icon, ListRow, Tooltip } from "@cela/design";
import type { GitTurnFile } from "~~/shared/types/git/change";

const list = $gitList();
const stage = $gitStage();

const isCurrent = (file: GitTurnFile): boolean => list.current?.path === file.path;
</script>

<template>
  <div class="turns" data-region="review-git-turns">
    <section v-for="group in stage.turns" :key="group.turn" class="turn">
      <div class="head">
        <GitBox
          :state="group.box"
          :tip="group.turn ? `Include all of turn ${group.turn} · space` : 'Include these · space'"
          @toggle="stage.toggleTurn(group)"
        />
        <CutText class="label" :text="group.label" />
        <span class="count mono-meta">{{ group.files.length }}</span>
      </div>
      <ListRow
        v-for="file in group.files"
        :key="`${group.turn}:${file.path}`"
        class="row"
        :current="isCurrent(file)"
        :data-tone="GitKinds.TONE[file.kind]"
        @click="list.pick(file.path, 'work')"
      >
        <GitBox :state="file.box" tip="Include this file · space" @toggle="stage.toggleTurn(group, file)" />
        <Icon class="icon" name="file" :size="14" />
        <span class="name">{{ file.path }}</span>
        <Tooltip :label="GitKinds.WORD[file.kind]">
          <span class="kind" :data-kind="file.kind">{{ file.kind }}</span>
        </Tooltip>
      </ListRow>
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
  @apply min-w-0 truncate ink-text-caption-strong;
}

.count {
  @apply flex-none text-ink-secondary normal-case;
}

.row {
  @apply min-h-6.5 gap-1.25 py-0 pr-2 pl-6 ink-text-body text-ink;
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
  @apply w-3 flex-none text-center ink-text-meta-strong text-ink-secondary;
}
</style>

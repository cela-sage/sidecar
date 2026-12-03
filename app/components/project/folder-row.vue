<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import type { FolderScan } from "~~/shared/types/project-proposal";

const { scan } = defineProps<{ scan: FolderScan }>();
const emit = defineEmits<{ leave: []; locate: []; openProject: [key: string] }>();

const issue = computed(() => ProjectDrafts.issueOf(scan));
const note = computed(() => ProjectDrafts.issueNoteOf(scan) ?? ProjectDrafts.quietNoteOf(scan));
const found = computed(() => ProjectDrafts.foundOf(scan));
const shown = computed(() => homePath(scan.path));
const canPick = ShellPicks.canPick();
</script>

<template>
  <div class="row" role="listitem" :data-issue="issue">
    <span class="mark" aria-hidden="true"><Icon name="folder" :size="12" /></span>
    <span class="what">
      <span class="head">
        <span class="name">{{ scan.name }}</span>
        <span v-for="one in found" :key="one" class="chip">{{ one }}</span>
      </span>
      <span class="path">{{ shown }}</span>
      <span v-if="note" class="note">{{ note }}</span>
    </span>
    <Icon v-if="issue" class="alert" name="circleAlert" label="Waits on you" :size="12" />
    <ProjectPickGate v-if="issue === 'gone'">
      <Button :disabled="!canPick" size="sm" @click="emit('locate')">Locate</Button>
    </ProjectPickGate>
    <Button
      v-if="issue === 'taken' && scan.heldBy"
      size="sm"
      @click="scan.heldBy && emit('openProject', scan.heldBy.key)"
      >Open {{ scan.heldBy.name }}</Button
    >
    <Tooltip label="Leave it out">
      <IconButton icon="x" label="Leave it out" size="sm" @click="emit('leave')" />
    </Tooltip>
  </div>
</template>

<style scoped>
.row {
  @apply flex min-h-13 items-center gap-2.5 border-t border-line py-1.5 pr-2 pl-3 first:border-t-0;
}

.mark {
  @apply inline-flex size-7 flex-none items-center justify-center rounded-lg bg-surface-raised text-ink-secondary;
}

.what {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.head {
  @apply flex min-w-0 items-center gap-1.25;
}

.name {
  @apply flex-none ink-text-body font-medium text-ink;
}

.row[data-issue="gone"] .name {
  @apply text-ink-secondary;
}

.chip {
  @apply flex-none rounded-sm bg-surface-raised px-1.25 py-px ink-text-meta font-medium tracking-wide text-ink-secondary;
}

.path {
  @apply truncate ink-text-meta text-ink-secondary;
}

.note {
  @apply ink-text-caption leading-snug text-pretty text-ink-secondary;
}

.row[data-issue="gone"] .note,
.row[data-issue="taken"] .note {
  @apply font-medium text-danger;
}

.alert {
  @apply flex-none text-danger;
}
</style>

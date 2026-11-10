<script lang="ts" setup>
import { CircleAlert, Folder, X } from "@lucide/vue";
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
    <span class="mark" aria-hidden="true"><UiIcon :icon="Folder" size="xs" /></span>
    <span class="what">
      <span class="head">
        <span class="name">{{ scan.name }}</span>
        <span v-for="one in found" :key="one" class="chip">{{ one }}</span>
      </span>
      <span class="path">{{ shown }}</span>
      <span v-if="note" class="note">{{ note }}</span>
    </span>
    <UiIcon v-if="issue" class="alert" :icon="CircleAlert" label="Waits on you" size="xs" />
    <span
      v-if="issue === 'gone'"
      class="locate"
      :data-off="!canPick"
      :data-tip="canPick ? undefined : ShellPicks.staleFor('folders')"
    >
      <UiButton :disabled="!canPick" size="xs" variant="outline" @click="emit('locate')">Locate</UiButton>
    </span>
    <UiButton
      v-if="issue === 'taken' && scan.heldBy"
      size="xs"
      variant="outline"
      @click="scan.heldBy && emit('openProject', scan.heldBy.key)"
      >Open {{ scan.heldBy.name }}</UiButton
    >
    <UiIconButton data-tip="Leave it out" :icon="X" label="Leave it out" size="xs" @click="emit('leave')" />
  </div>
</template>

<style scoped>
.row {
  @apply flex min-h-13 items-center gap-2.5 border-t border-border py-1.5 pr-2 pl-3 first:border-t-0;
}

.mark {
  @apply inline-flex size-7 flex-none items-center justify-center rounded-lg bg-sunken text-muted;
}

.what {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.head {
  @apply flex min-w-0 items-center gap-1.25;
}

.name {
  @apply flex-none typo-body font-bold text-fg;
}

.row[data-issue="gone"] .name {
  @apply text-muted;
}

.chip {
  @apply flex-none rounded-sm bg-sunken px-1.25 py-px typo-mono-nano font-semibold tracking-wide text-muted;
}

.path {
  @apply truncate typo-mono-micro text-muted;
}

.note {
  @apply typo-micro leading-snug text-muted text-pretty;
}

.row[data-issue="gone"] .note,
.row[data-issue="taken"] .note {
  @apply font-semibold text-error;
}

.alert {
  @apply flex-none text-error;
}

.locate {
  @apply flex-none;
}

.locate[data-off="true"] {
  @apply cursor-not-allowed;
}

.locate[data-off="true"] :deep(button) {
  @apply pointer-events-none;
}
</style>

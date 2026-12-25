<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import type { FolderScan } from "~~/shared/types/project";

const { at, scan } = defineProps<{ scan: FolderScan; at: number }>();
const emit = defineEmits<{ leave: []; locate: []; openProject: [key: string] }>();

// Read once, because a cue that moves while it plays starts over.
const [mark, name, path, act] = [0, 0.05, 0.15, 0.25].map((late) => at + late);
const issue = computed(() => DraftFolders.issueOf(scan));
const note = computed(() => DraftFolders.noteOf(scan));
const canPick = ShellPicks.canPick();
// The name stands beside it, so it says only where the folder is.
const home = computed(() => homePath(scan.path.slice(0, scan.path.lastIndexOf("/"))) || "/");
</script>

<template>
  <div class="row" role="listitem" :data-issue="issue">
    <span class="mark ink-cue ink-swell" aria-hidden="true" :style="{ '--at': mark, '--for': 0.6 }">
      <Icon :data-film="`folder:${scan.path}`" name="folder" :size="18" />
    </span>
    <span class="what">
      <span class="ink-kinetic__mask">
        <span class="name ink-cue ink-rise" :style="{ '--at': name, '--for': 0.7 }">{{ scan.name }}</span>
      </span>
      <span v-if="note" class="note">{{ note }}</span>
    </span>
    <span v-if="!note" class="path ink-cue ink-in" :style="{ '--at': path }">{{ home }}</span>
    <span class="acts ink-cue ink-in" :style="{ '--at': act }">
      <ProjectPickGate v-if="issue === 'gone'">
        <Button :disabled="!canPick" size="sm" @click="emit('locate')">Locate</Button>
      </ProjectPickGate>
      <Button
        v-if="issue === 'taken' && scan.heldBy"
        size="sm"
        @click="scan.heldBy && emit('openProject', scan.heldBy.key)"
      >
        Open {{ scan.heldBy.name }}
      </Button>
      <Tooltip label="Leave it out">
        <IconButton icon="x" :label="`Leave ${scan.name} out`" size="sm" @click="emit('leave')" />
      </Tooltip>
    </span>
  </div>
</template>

<style scoped>
.row {
  @apply mb-1.5 flex min-h-14 items-center gap-3 rounded-xl bg-surface-raised py-2 pr-3 pl-4.5;
}

.mark {
  @apply grid flex-none place-items-center text-ink-tertiary;
}

.what {
  @apply flex min-w-0 flex-col text-left;
}

.name {
  @apply block truncate ink-text-heading text-ink;
}

.row[data-issue="gone"] .name {
  @apply text-ink-secondary;
}

.path {
  @apply min-w-0 flex-1 truncate text-right ink-text-code text-ink-tertiary;
}

.note {
  @apply ink-text-small text-pretty text-danger;
}

.acts {
  @apply ml-auto flex flex-none items-center gap-1;
}
</style>

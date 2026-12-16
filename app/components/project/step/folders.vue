<script lang="ts" setup>
import { ErrorLine, Icon } from "@cela/design";
import type { FolderScan } from "~~/shared/types/project-proposal";

const np = $newProject();
const flow = $projectFlow();
const canPick = ShellPicks.canPick();

const locate = async (scan: FolderScan): Promise<void> => {
  const [picked] = await ShellPicks.folders();
  if (picked) await np.replaceFolder(scan.path, picked);
};
</script>

<template>
  <div class="list" role="list">
    <ProjectFolderRow
      v-for="scan in np.scanned"
      :key="scan.path"
      :scan="scan"
      @leave="np.removeFolder(scan.path)"
      @locate="locate(scan)"
      @open-project="(key) => flow.openEdit(key)"
    />
    <ProjectPickGate is-labelled tip="Opens your system's folder picker">
      <button class="add plain-button focusable" type="button" :disabled="!canPick" @click="np.pick()">
        <span class="plus" aria-hidden="true"><Icon name="plus" :size="12" /></span
        >{{ canPick ? "Add a folder" : ShellPicks.staleFor("folders") }}
      </button>
    </ProjectPickGate>
    <ErrorLine v-if="flow.isDropRefused" class="refused" :text="flow.staleTip('folders')" />
  </div>
</template>

<style scoped>
.list {
  @apply flex flex-col overflow-hidden rounded-lg border border-line;
}

.refused {
  @apply border-t border-line px-3 py-2.5;
}

.add {
  @apply flex h-11 w-full items-center gap-2.5 border-0 border-t border-line bg-transparent px-3 text-left ink-text-caption font-medium text-ink-secondary enabled:hover:bg-surface-raised enabled:hover:text-ink;
}

.plus {
  @apply inline-flex size-7 items-center justify-center;
}
</style>

<script lang="ts" setup>
import { Button, ErrorLine, Icon } from "@cela/design";
import type { FolderScan } from "~~/shared/types/project";

const np = $newProject();
const flow = $projectFlow();
const bar = $frontProject();
const canPick = ShellPicks.canPick();

const openProject = (key: string): void => {
  flow.close();
  bar.pick(key);
};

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
      @open-project="openProject"
    />
    <ProjectPickGate is-labelled tip="Opens your system's folder picker">
      <div class="add-row">
        <Button :disabled="!canPick" size="sm" variant="ghost" @click="np.pick()">
          <Icon name="plus" :size="12" />{{ canPick ? "Add a folder" : ShellPicks.staleFor("folders") }}
        </Button>
      </div>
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

.add-row {
  @apply flex h-11 items-center border-t border-line px-1.5;
}
</style>

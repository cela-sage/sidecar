<script lang="ts" setup>
import { ErrorLine, Icon } from "@cela/design";
import type { FolderScan } from "~~/shared/types/project";
import type { FoldersPlaces } from "~/utils/project";

const { places } = defineProps<{ places: FoldersPlaces }>();

const np = $newProject();
const ask = $projectAsk();
const flow = $projectFlow();
const front = $frontProject();
const canPick = ShellPicks.canPick();

const FIRST = 0.15;
const APART = 0.08;
const folders = np.draft.folders.length;
const isSettled = ref(false);

const openProject = (key: string): void => {
  flow.close();
  front.pick(key);
};

const leave = ({ name, path }: FolderScan): void => {
  np.removeFolder(path);
  ask.made(`ok, ${name} is out`);
};

const add = (): void => {
  ask.hush();
  void np.pick();
};

const locate = async (scan: FolderScan): Promise<void> => {
  const [picked] = await ShellPicks.folders();
  if (picked) await np.replaceFolder(scan.path, picked);
};

onMounted(() => (isSettled.value = true));
</script>

<template>
  <div class="folders" :style="{ '--h': `${places.list.h}px`, '--y': `${places.list.y}px` }" @click.stop>
    <div class="list" data-space="folders">
      <TransitionGroup name="ink-fold" role="list" tag="div">
        <div v-for="(scan, index) in np.scanned" :key="scan.path" class="ink-fold">
          <div class="ink-fold__body">
            <ProjectFolderRow
              :at="isSettled ? FIRST : FIRST + APART * index"
              :scan="scan"
              @leave="leave(scan)"
              @locate="locate(scan)"
              @open-project="openProject"
            />
          </div>
        </div>
      </TransitionGroup>
      <ProjectPickGate is-labelled>
        <button
          class="add ink-cue ink-in plain-button focusable"
          :disabled="!canPick"
          :style="{ '--at': FIRST + APART * folders }"
          type="button"
          @click="add"
        >
          <Icon name="plus" :size="18" />
          {{ canPick ? "Add a folder" : ShellPicks.staleFor("folders") }}
        </button>
      </ProjectPickGate>
    </div>
    <ErrorLine v-if="flow.isDropRefused" :text="flow.staleTip('folders')" />
  </div>
</template>

<style scoped>
.folders {
  @apply absolute inset-x-6 top-(--y) flex flex-col items-center gap-3 transition-[top] duration-travel ease-in-out motion-reduce:transition-none;
}

.list {
  @apply max-h-(--h) w-120 max-w-full scrollbar-none overflow-y-auto rounded-xl;
  --ink-fill: var(--surface);
}

.list > :deep(.ink-tip) {
  @apply flex;
}

.list > :deep(.ink-tip) > * {
  @apply flex-1;
}

.add {
  @apply box-border flex h-14 w-full items-center gap-3 rounded-xl border border-line bg-transparent px-4.5 ink-text-heading text-ink-secondary transition-colors duration-quick ease-out hover:bg-surface-raised hover:text-ink;
}
</style>

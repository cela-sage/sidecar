<script lang="ts" setup>
import { ErrorLine, Icon } from "@cela/design";
import type { FolderScan } from "~~/shared/types/project";

const np = $newProject();
const flow = $projectFlow();
const bar = $frontProject();
const canPick = ShellPicks.canPick();

const FIRST = 0.15;
const APART = 0.08;
const folders = np.draft.folders.length;
const isSettled = ref(false);

const openProject = (key: string): void => {
  flow.close();
  bar.pick(key);
};

// Enter goes on once there are folders, so the button that found them lets go of it.
const add = async ({ currentTarget }: MouseEvent): Promise<void> => {
  await np.pick();
  if (np.scanned.length && currentTarget instanceof HTMLElement) currentTarget.blur();
};

const locate = async (scan: FolderScan): Promise<void> => {
  const [picked] = await ShellPicks.folders();
  if (picked) await np.replaceFolder(scan.path, picked);
};

onMounted(() => (isSettled.value = true));
</script>

<template>
  <div class="folders">
    <ProjectTitle :at="0.2" text="Pick the folders." />
    <div class="box" data-space="folders">
      <TransitionGroup name="ink-fold" role="list" tag="div">
        <div v-for="(scan, index) in np.scanned" :key="scan.path" class="ink-fold">
          <div class="ink-fold__body">
            <ProjectFolderRow
              :at="isSettled ? FIRST : FIRST + APART * index"
              :scan="scan"
              @leave="np.removeFolder(scan.path)"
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
          <Icon name="plus" />{{ canPick ? "Add a folder" : ShellPicks.staleFor("folders") }}
        </button>
      </ProjectPickGate>
    </div>
    <ErrorLine v-if="flow.isDropRefused" :text="flow.staleTip('folders')" />
  </div>
</template>

<style scoped>
.folders {
  @apply absolute inset-x-6 top-14 bottom-33 flex flex-col items-center justify-center gap-8;
}

.box {
  @apply box-border flex min-h-0 w-140 max-w-full scrollbar-thin flex-col gap-0.5 overflow-y-auto rounded-xl bg-surface-raised p-3;
  --ink-fill: var(--surface);
}

.add {
  @apply flex h-8 w-full items-center gap-2 rounded-md px-3 ink-text-small text-ink-tertiary transition-colors duration-quick ease-out hover:bg-surface hover:text-ink;
}
</style>

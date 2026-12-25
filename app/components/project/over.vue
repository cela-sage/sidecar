<script lang="ts" setup>
import { Film } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import { delay } from "es-toolkit";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

// Whether Claude Code is there decides the first button, and the opening waits this long at most to know.
const SETUP_WAITS_MS = 800;

const flow = $projectFlow();
const setup = $setup();
const task = $task();
const np = $newProject();
const dropping = ref(0);
const canPick = ShellPicks.canPick();
const { arrive, film, open } = useProjectOpening();
const bar = useTemplateRef<HTMLElement>("bar");
useTrafficLights(() => (flow.coversBar ? (bar.value ?? undefined) : undefined));

const isEmpty = computed(() => flow.isFirst && !flow.isOpen);
const isShown = computed(() => flow.isOpen || isEmpty.value);
const acceptsFolders = computed(() => isEmpty.value || flow.step === "folders");

const choose = async (): Promise<void> => {
  if (setup.isNeeded) return flow.goTo("folders");
  await np.pick();
  if (np.hasDraft) await flow.goTo("folders");
};

const foldersIn = (event: DragEvent): string[] => {
  const items = [...(event.dataTransfer?.items ?? [])].filter((one) => one.webkitGetAsEntry()?.isDirectory);
  return items.flatMap((one) => {
    const file = one.getAsFile();
    return (file && ShellPicks.pathOf(file)) || [];
  });
};

useEventListener(window, "dragover", (event: DragEvent) => {
  if (!acceptsFolders.value || !event.dataTransfer?.types.includes("Files")) return;
  event.preventDefault();
  if (canPick) dropping.value = event.dataTransfer.items.length;
});

useEventListener(window, "dragleave", (event: DragEvent) => {
  if (!event.relatedTarget) dropping.value = 0;
});

useEventListener(window, "drop", async (event: DragEvent) => {
  if (!acceptsFolders.value) return;
  event.preventDefault();
  dropping.value = 0;
  flow.isDropRefused = !canPick;
  if (!canPick) return;
  const paths = foldersIn(event);
  if (!paths.length) return;
  await np.addFolders(paths);
  await flow.goTo("folders");
});

useShortcuts(
  { "Mod+O": { inInput: true, run: () => void choose() } },
  { layer: Layer.Surface, when: () => acceptsFolders.value && canPick },
);

useShortcuts(
  { Enter: () => void choose() },
  { layer: Layer.Surface, when: () => isEmpty.value && setup.isNeeded && canPick },
);

// Held while onboarding is open, because the project it makes exists before its last screen is over.
watch(
  () => [flow.isRead, flow.isOpen, task.projects.length] as const,
  ([isRead, isOpen, count]) => {
    if (isRead && !isOpen) flow.isFirst = !count;
  },
);

onMounted(async () => {
  await task.reloadProjects();
  if (!task.projects.length) await Promise.race([setup.load(), delay(SETUP_WAITS_MS)]);
  flow.isFirst = !task.projects.length;
  flow.isRead = true;
  if (flow.isFirst && np.hasDraft) flow.openNew();
});
</script>

<template>
  <div
    v-if="isShown"
    class="over"
    :data-covers="flow.coversTree"
    :data-first="flow.isFirst"
    :data-phase="flow.phase"
    :inert="flow.phase !== 'idle'"
  >
    <div class="panel">
      <div v-if="flow.isFirst" ref="bar" class="bar" aria-hidden="true" />
      <ProjectFirst v-if="isEmpty" :dropping="dropping" @choose="choose" />
      <ProjectFlow v-else-if="flow.step" @open="open" />
    </div>
    <Film v-if="film" class="air" aria-hidden="true" :make="film" @end="arrive" />
  </div>
</template>

<style scoped>
.over {
  @apply absolute inset-0 z-24;
}

.over[data-covers="true"] {
  @apply fixed inset-0;
}

.over[data-first="true"] {
  @apply inset-0;
}

/* The window it opens into waits under it until everything is in its place. */
.over:not([data-phase="idle"]) {
  @apply z-31;
}

.panel {
  @apply relative size-full overflow-hidden bg-surface;
}

.over[data-phase="opening"],
.over[data-phase="opening"] .panel {
  @apply pointer-events-none overflow-visible bg-transparent;
}

.bar {
  @apply absolute inset-x-0 top-0 h-13;
}

.shell[data-drags="true"] .bar {
  app-region: drag;
}

.air {
  @apply pointer-events-none fixed inset-0;
}
</style>

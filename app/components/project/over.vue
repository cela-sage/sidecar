<script lang="ts" setup>
import { Film } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const flow = $projectFlow();
const task = $task();
const np = $newProject();
const dropping = ref(0);
const canPick = ShellPicks.canPick();
const { arrive, film, open } = useProjectOpening();
const bar = useTemplateRef<HTMLElement>("bar");
useTrafficLights(() => (flow.coversBar ? (bar.value ?? undefined) : undefined));

const isEmpty = computed(() => flow.isFirst && !flow.isOpen);
const isShown = computed(() => flow.isOpen || isEmpty.value);
const placeNew = computed(() => (flow.place.view === "new" ? flow.place : undefined));
const placeRules = computed(() => (flow.place.view === "rules" ? flow.place : undefined));
const acceptsFolders = computed(() => isEmpty.value || placeNew.value?.step === "folders");

const choose = async (): Promise<void> => {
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
useShortcuts({}, { dismiss: () => flow.close(), layer: Layer.Surface, when: () => !!placeRules.value });

// Held while onboarding is open, because the project it makes exists before its last screen is over.
watch(
  () => [flow.isRead, flow.isOpen, task.projects.length] as const,
  ([isRead, isOpen, count]) => {
    if (isRead && !isOpen) flow.isFirst = !count;
  },
);

onMounted(async () => {
  await task.reloadProjects();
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
      <ProjectFlow v-else-if="placeNew" :step="placeNew.step" @open="open" />
      <ProjectRule v-else-if="placeRules" :address="placeRules.address" />
    </div>
    <div class="air" aria-hidden="true" data-air />
    <Film v-if="film" class="air" aria-hidden="true" :make="film" @end="arrive" />
  </div>
</template>

<style scoped>
.over {
  @apply absolute inset-0 z-24;
}

.over[data-covers="true"] {
  @apply fixed top-11.5 right-12 bottom-7.5 left-12;
}

.over[data-first="true"] {
  @apply inset-0 bg-canvas p-2;
}

/* The door it opens onto lies over the panes, and waits under it until everything is in its place. */
.over:not([data-phase="idle"]) {
  @apply z-31;
}

.panel {
  @apply relative size-full overflow-hidden bg-surface;
}

.over[data-covers="true"] .panel {
  @apply box-border rounded-lg border border-line;
}

.over[data-phase="opening"],
.over[data-phase="opening"] .panel {
  @apply pointer-events-none overflow-visible border-transparent bg-transparent;
}

.bar {
  @apply absolute inset-x-0 top-0 h-14;
}

.shell[data-drags="true"] .bar {
  app-region: drag;
}

.air {
  @apply pointer-events-none fixed inset-0;
}

.air > :deep(span) {
  @apply absolute origin-top-left whitespace-nowrap;
}
</style>

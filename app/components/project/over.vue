<script lang="ts" setup>
import { Film } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import { delay } from "es-toolkit";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

// Whether Claude Code is there decides the step a draft opens on, which waits this long at most to know.
const SETUP_WAITS_MS = 800;

const { editor, flow } = $project();
const leaving = $leaving();
const sidecar = $sidecar();
const { status } = $setup();
const task = $task();
const dropping = ref(0);
const canPick = ShellPicks.canPick();
const { arrive, film, open } = useProjectOpening();
const bar = useTemplateRef<HTMLElement>("bar");
useTrafficLights(() => (flow.coversBar ? (bar.value ?? undefined) : undefined));

const isHeld = computed(() => !!sidecar.failure || flow.phase !== "idle");
const isEmpty = computed(() => flow.isFirst && !flow.isOpen);
const acceptsFolders = computed(() => isEmpty.value || flow.step === "folders");

const choose = async (): Promise<void> => {
  if (status.isNeeded) return flow.goTo("folders");
  await editor.pick();
  if (editor.hasDraft) await flow.goTo("folders");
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
  await editor.addFolders(paths);
  await flow.goTo("folders");
});

useShortcuts(
  { "Mod+O": { inInput: true, run: () => void choose() } },
  { layer: Layer.Surface, when: () => acceptsFolders.value && canPick },
);

useShortcuts(
  { Enter: () => void choose() },
  { layer: Layer.Surface, when: () => isEmpty.value && status.isNeeded && canPick },
);

// Held while onboarding is open, because the project it makes exists before its last screen is over, and while the last project leaves.
watch(
  () => [flow.isRead, flow.isOpen || !!leaving.project, task.projects.length] as const,
  ([isRead, isHeldBack, count]) => {
    if (isRead && !isHeldBack) flow.isFirst = !count;
  },
);

onMounted(async () => {
  await task.reloadProjects();
  const isFirst = !task.projects.length;
  const setup = isFirst ? status.load() : undefined;
  if (setup && editor.hasDraft) await Promise.race([setup, delay(SETUP_WAITS_MS)]);
  flow.isFirst = isFirst;
  flow.isRead = true;
  if (isFirst && editor.hasDraft) flow.openNew();
});
</script>

<template>
  <Transition name="over" :css="!leaving.project">
    <div v-if="flow.isShown" class="over" :data-phase="flow.phase" :data-read="flow.isRead" :inert="isHeld">
      <div class="panel">
        <div ref="bar" class="bar" aria-hidden="true" />
        <ProjectFirst v-if="isEmpty" :dropping="dropping" @choose="choose" />
        <ProjectFlow v-else-if="flow.step" @open="open" />
      </div>
      <Film v-if="film" class="air" aria-hidden="true" :make="film" @end="arrive" />
    </div>
  </Transition>
</template>

<style scoped>
.over {
  @apply absolute inset-0 z-24;
}

.over-enter-active,
.over-leave-active {
  @apply transition-opacity duration-base ease-out motion-reduce:transition-none;
}

.over-enter-from,
.over-leave-to {
  @apply opacity-0;
}

.over-leave-active {
  @apply pointer-events-none;
}

/* The window is already in its place once a project opens or the projects are read, so nothing fades over it. */
.over-leave-active:is(:not([data-phase="idle"]), [data-read="false"]) {
  @apply hidden;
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
  @apply absolute inset-x-0 top-0 h-11;
}

.shell[data-drags="true"] .bar {
  app-region: drag;
}

.air {
  @apply pointer-events-none fixed inset-0;
}
</style>

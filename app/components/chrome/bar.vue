<script lang="ts" setup>
import { TitleBar } from "@cela/design";
import { useResizeObserver } from "@vueuse/core";
import { useShortcuts } from "~/composables/chrome/shortcut";

const sc = useSidecar();
const nav = $nav();
const search = $search();
const bar = $frontProject();
const door = $door();
const stack = $noticeStack();
const task = $task();
const titlebar = useTemplateRef<{ $el: HTMLElement }>("titlebar");
// The tree's own order of keys, so the project's icon takes the same hue here as in the tree.
const tint = computed(() =>
  Tasks.tintOf(
    bar.project?.key,
    task.projects.map((one) => one.key),
  ),
);

const backTip = computed(() => (nav.back ? `Back to ${nav.labelOf(nav.back.place)}` : "Back"));

const LIGHTS = { height: 12, inset: 12, width: 52 };

// The desktop shell draws macOS's buttons in the bar's left padding, and only the page knows where the bar sits.
useResizeObserver(
  () => titlebar.value?.$el,
  ([entry]) => {
    const bar = entry?.target;
    if (!(bar instanceof HTMLElement) || bar.closest<HTMLElement>(".shell")?.dataset.lights !== "true") return;
    const rect = bar.getBoundingClientRect();
    sidecarShell().placeLights({
      height: LIGHTS.height,
      width: LIGHTS.width,
      x: rect.x + LIGHTS.inset,
      y: rect.y + (rect.height - LIGHTS.height) / 2,
    });
  },
);

// A web page in front owns ⌘[ for its own history, and Monaco owns it for outdent.
const isOwnedElsewhere = (): boolean =>
  (areBrowserKeysLive() && sc.artifact.value?.kind === "web") || !!document.activeElement?.closest(".monaco-editor");

useShortcuts(
  {
    "Mod+BracketLeft": () => nav.move(-1),
    "Mod+BracketRight": () => nav.move(1),
  },
  { when: () => !isOwnedElsewhere() && !sc.failure.value },
);

void task.loadProjects();
</script>

<template>
  <TitleBar
    ref="titlebar"
    aria-label="Window"
    back-kbd="⌘["
    :back-disabled="!nav.back"
    :back-tip="backTip"
    :chief-open="door.isOpen"
    class="bar"
    data-region="item-bar"
    :needs="stack.here.needs"
    :project="bar.project?.name ?? 'No project'"
    search="Search agents, channels and threads"
    search-kbd="⌘⇧F"
    @back="nav.move(-1)"
    @chief="door.isOpen = !door.isOpen"
    @search="search.open()"
  >
    <template v-if="bar.project" #face>
      <ProjectFace
        :icon="bar.project.icon"
        :image="bar.project.image"
        :name="bar.project.name"
        :project="bar.project.key"
        :tint="tint"
      />
    </template>
    <template #projects="{ close }">
      <ChromeShellProject @close="close" />
    </template>
    <template #run>
      <slot />
    </template>
  </TitleBar>
</template>

<style scoped>
.bar {
  @apply col-span-full min-w-0;
}

.bar :deep(.ink-chip[aria-haspopup="menu"]) {
  --ink-fill: transparent;
}

/* The traffic lights take the bar's first 64 pt, so Back starts after them, where it always stood. */
.shell[data-lights="true"] .bar {
  --ink-titlebar-inset: --spacing(16);
}

/* Never :global() here: Vue's scoped compiler keeps only what is inside it, which made the whole shell the drag region. */
.shell[data-drags="true"] .bar {
  app-region: drag;
}

.shell[data-drags="true"] .bar > :deep(*) {
  app-region: no-drag;
}
</style>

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
const projectsAt = ref<DOMRect>();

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

const openProjects = (event: MouseEvent): void => {
  const chip = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined;
  projectsAt.value = projectsAt.value ? undefined : chip?.getBoundingClientRect();
};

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
    :needs="stack.needs"
    :project="bar.project?.name ?? 'No project'"
    :project-open="!!projectsAt"
    search="Search agents, channels and threads"
    search-kbd="⌘⇧F"
    @back="nav.move(-1)"
    @chief="door.isOpen = !door.isOpen"
    @project="openProjects"
    @search="search.open()"
  >
    <template #run>
      <slot />
      <ChromeShellProject v-if="projectsAt" :at="projectsAt" @close="projectsAt = undefined" />
    </template>
  </TitleBar>
</template>

<style scoped>
.bar {
  @apply col-span-full min-w-0;
}

.bar > :deep(.ink-chip[aria-haspopup="menu"]) {
  --ink-fill: transparent;
}

.shell[data-lights="true"] .bar {
  @apply pl-[calc(--spacing(3)+--spacing(13)+--spacing(2))];
}

/* Never :global() here: Vue's scoped compiler keeps only what is inside it, which made the whole shell the drag region. */
.shell[data-drags="true"] .bar {
  app-region: drag;
}

.shell[data-drags="true"] .bar > :deep(*) {
  app-region: no-drag;
}
</style>

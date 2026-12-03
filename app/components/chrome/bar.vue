<script lang="ts" setup>
import { AgentAvatar, Chip, Icon, IconButton, Tooltip } from "@cela/design";
import { useResizeObserver } from "@vueuse/core";
import { useShortcuts } from "~/composables/chrome/shortcut";

const sc = useSidecar();
const nav = $nav();
const search = $search();
const bar = $frontProject();
const door = $door();
const notices = $notices();
const stack = $noticeStack();
const task = $task();
const lights = useTemplateRef<HTMLElement>("lights");
const projectsAt = ref<DOMRect>();

const needs = computed(() => notices.open.length + (stack.stoppedCard ? 1 : 0));
const backTip = computed(() => (nav.back ? `Back to ${nav.labelOf(nav.back.place)}` : "Back"));

// The desktop shell draws macOS's buttons on this spacer, and only the page knows where the row puts it.
useResizeObserver(lights, ([entry]) => {
  const rect = entry?.target.getBoundingClientRect();
  if (rect?.width) sidecarShell().placeLights({ height: rect.height, width: rect.width, x: rect.x, y: rect.y });
});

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
  <header class="ink-titlebar bar" aria-label="Window" data-region="item-bar">
    <span ref="lights" class="lights" aria-hidden="true" />
    <Tooltip :label="backTip" kbd="⌘[" side="bottom">
      <IconButton :disabled="!nav.back" icon="chevronLeft" label="Back" @click="nav.move(-1)" />
    </Tooltip>
    <Chip
      aria-haspopup="menu"
      :aria-expanded="!!projectsAt"
      :aria-label="`Switch project, current project ${bar.project?.name ?? 'none'}`"
      caret
      class="project"
      :dot="!!bar.project"
      :value="bar.project?.name ?? 'No project'"
      @click="openProjects"
    />
    <ChromeShellProject v-if="projectsAt" :at="projectsAt" @close="projectsAt = undefined" />
    <button class="ink-titlebar__search" data-region="search-bar" type="button" @click="search.open()">
      <Icon name="search" />
      <span>Search agents, channels and threads</span>
      <kbd class="ink-titlebar__key">⌘⇧F</kbd>
    </button>
    <slot />
    <button
      :aria-current="door.isOpen ? 'page' : undefined"
      aria-label="Chief of Staff"
      class="ink-titlebar__chief"
      data-region="chief"
      type="button"
      @click="door.isOpen = !door.isOpen"
    >
      <AgentAvatar name="Chief of Staff" rank="chief" :size="22" :state="needs ? 'needs' : 'idle'" />
      <span v-if="needs">{{ needs === 1 ? "1 needs you" : `${needs} need you` }}</span>
    </button>
  </header>
</template>

<style scoped>
.bar {
  @apply col-span-full min-w-0;
}

.project {
  --ink-fill: transparent;
}

.lights {
  @apply hidden h-3 w-13 flex-none;
}

.shell[data-lights="true"] .lights {
  @apply block;
}

/* Never :global() here: Vue's scoped compiler keeps only what is inside it, which made the whole shell the drag region. */
.shell[data-drags="true"] .bar {
  app-region: drag;
}

.shell[data-drags="true"] .bar > :not(.lights) {
  app-region: no-drag;
}
</style>

<script lang="ts" setup>
import { Icon, IconButton, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";

const sidecar = $sidecar();
const nav = $nav();
const bar = $frontProject();
const flow = $projectFlow();
const cover = $cover();
const task = $task();
const { config, isRunning, run, stop } = useFrontRun();
const top = useTemplateRef<HTMLElement>("top");
const name = computed(() => bar.project?.name ?? "No project");
const tint = computed(() =>
  Tasks.tintOf(
    bar.project?.key,
    task.projects.map(({ key }) => key),
  ),
);

// The sidebar slides in from outside the window as a project opens, and the lights wait where they are until it stands.
useTrafficLights(() => (flow.coversBar || flow.phase === "opening" ? undefined : (top.value ?? undefined)));

// A web page in front owns ⌘[ for its own history, and Monaco owns it for outdent.
const isOwnedElsewhere = (): boolean =>
  (areBrowserKeysLive() && sidecar.artifact?.kind === "web") || !!document.activeElement?.closest(".monaco-editor");

useShortcuts(
  {
    "Mod+BracketLeft": () => nav.move(-1),
    "Mod+BracketRight": () => nav.move(1),
  },
  { when: () => !isOwnedElsewhere() && !sidecar.failure },
);
// ⌃R stays the shell's history search inside the terminal.
const isInTerminal = (): boolean => !!document.activeElement?.closest(".xterm");

useShortcuts({
  "Ctrl+R": {
    run: () => run(),
    when: () => !!config.value && !isRunning.value && !isInTerminal() && !areBrowserKeysLive(),
  },
  "Mod+Shift+R": { run: () => run(), when: isRunning },
  "Mod+F2": { run: stop, when: isRunning },
});
useShortcuts({ "Mod+Comma": { inInput: true, run: cover.toggleSettings } }, { when: () => !sidecar.failure });

void task.loadProjects();
</script>

<template>
  <header ref="top" class="top window-head" data-region="side-top">
    <Popover align="start" placement="bottom">
      <template #trigger="{ open }">
        <button
          class="project plain-button focusable"
          type="button"
          aria-haspopup="menu"
          :aria-expanded="open"
          :aria-label="`Switch project, current project ${name}`"
        >
          <ProjectFace
            v-if="bar.project"
            :icon="bar.project.icon"
            :image="bar.project.image"
            :name="name"
            :project="bar.project.key"
            :tint="tint"
          />
          <span class="name">{{ name }}</span>
          <Icon name="chevronDown" :size="16" />
        </button>
      </template>
      <template #default="{ close }">
        <ChromeSideProject @close="close" />
      </template>
    </Popover>
    <Tooltip kbd="⌘," label="Settings" side="bottom">
      <IconButton :aria-pressed="cover.isSettings" icon="sliders" label="Settings" @click="cover.toggleSettings()" />
    </Tooltip>
  </header>
</template>

<style scoped>
.top {
  @apply flex h-13 flex-none items-center justify-between gap-1 px-2;
}

/* The traffic lights stand in the panel's first 72 pt, and the project's button keeps clear of them when it is lit. */
.shell[data-lights="true"] .top {
  @apply pl-20;
}

.project {
  @apply flex h-9 min-w-0 items-center gap-1 rounded-full border-0 bg-transparent px-2 ink-text-subheading text-ink transition-colors duration-quick ease-out hover:bg-surface-raised;
}

.project[aria-expanded="true"] {
  @apply bg-surface-raised;
}

.project > svg {
  @apply flex-none text-ink-tertiary;
}

.name {
  @apply min-w-0 truncate;
}

@container side (max-width: 9rem) {
  .top > * {
    @apply hidden;
  }
}
</style>

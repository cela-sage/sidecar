<script lang="ts" setup>
import { Badge, Icon, IconButton, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";

const sidecar = $sidecar();
const nav = $nav();
const front = $frontProject();
const { flow } = $project();
const settings = $settings();
const leaving = $leaving();
const task = $task();
const { needs } = $notice();
const { config, isRunning, run, stop } = useFrontRun();
const bar = useTemplateRef<HTMLElement>("bar");
const name = computed(() => front.project?.name ?? "No project");
const waiting = computed(() => needs.here.cards.length);
const tint = computed(() =>
  Tasks.tintOf(
    front.project?.key,
    task.projects.map(({ key }) => key),
  ),
);

// The sidebar slides in from outside the window as a project opens, and the lights wait where they are until it stands.
const isBarCovered = computed(() => flow.coversBar || flow.phase === "opening" || leaving.isShown);
useTrafficLights(() => (isBarCovered.value ? undefined : (bar.value ?? undefined)));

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
useShortcuts(
  { "Mod+Comma": { inInput: true, run: settings.toggle } },
  { when: () => !sidecar.failure && !flow.covers && !leaving.isShown },
);

void task.loadProjects();
</script>

<template>
  <header class="top window-head" data-region="side-top">
    <div ref="bar" class="bar">
      <Tooltip kbd="⌘," label="Settings" side="bottom">
        <IconButton
          :aria-expanded="settings.isOpen"
          data-region="side-settings"
          icon="sliders"
          label="Settings"
          @click="settings.toggle()"
        />
      </Tooltip>
    </div>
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
            v-if="front.project"
            class="face"
            :icon="front.project.icon"
            :image="front.project.image"
            :name="name"
            :project="front.project.key"
            :tint="tint"
          />
          <span class="name">{{ name }}</span>
          <Badge v-if="waiting" class="waiting" needs>{{ waiting }}</Badge>
          <Icon name="chevronDown" :size="16" />
        </button>
      </template>
      <template #default="{ close }">
        <ChromeSideProject @close="close" />
      </template>
    </Popover>
  </header>
</template>

<style scoped>
.top {
  @apply flex h-13 flex-none flex-row-reverse items-center justify-between gap-1 px-2;
}

.bar {
  @apply flex h-11 flex-none items-center justify-end;
}

/* The traffic lights share their row with Settings alone, so a long project name has a row to itself. */
.shell[data-lights="true"] .top {
  @apply h-auto flex-col items-start justify-start gap-0 pb-1.5;
}

.shell[data-lights="true"] .bar {
  @apply -mx-2 self-stretch px-2;
}

.top > :deep(.ink-popover__trigger) {
  @apply max-w-full min-w-0;
}

.project {
  @apply flex h-9 min-w-0 items-center gap-2 rounded-full border-0 bg-transparent px-2 ink-text-subheading text-ink transition-colors duration-quick ease-out hover:bg-surface-raised;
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

/* What waits is said once the menu is open, on the first line it makes of this button. */
.waiting {
  @apply hidden;
}

.ink-popover__mouth .waiting {
  @apply inline-flex;
}

.ink-popover__mouth .name {
  @apply flex-1;
}

.face {
  @apply transition-[scale] duration-base ease-out;
}

@container side (max-width: 9rem) {
  .bar > *,
  .project > :not(.face) {
    @apply hidden;
  }

  .project {
    @apply px-6.5;
  }

  .face {
    scale: calc(36 / 28);
  }
}
</style>

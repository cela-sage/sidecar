<script lang="ts" setup>
import { ErrorLine, Icon, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { DockTool } from "~/stores/dock";
import type { RunStatus } from "~~/shared/types/run";

const dock = $dock();
const shell = useDockShell();

const isIn = (tool: DockTool): boolean => dock.isOpen && dock.tool === tool;

const status = computed((): RunStatus | undefined => {
  const mine = dock.runs.filter((one) => !one.task).map((one) => one.status);
  return (["failed", "running"] as const).find((one) => mine.includes(one));
});

useShortcuts({
  "Alt+F12": () => dock.press("terminal"),
  "Mod+Digit9": { run: () => dock.press("git"), when: () => dock.hasGit },
  "Mod+T": { run: shell.open, when: () => dock.isOpen },
});
</script>

<template>
  <div v-if="dock.isReady" class="strip" data-region="dock-strip">
    <Tooltip v-if="dock.hasGit" kbd="⌘9" :label="`${dock.front.name}'s branches and commits`">
      <button
        class="tool plain-button focusable"
        type="button"
        aria-controls="dock"
        :aria-expanded="isIn('git')"
        @click="dock.press('git')"
      >
        <Icon name="gitBranch" :size="14" />
        Git
      </button>
    </Tooltip>
    <Tooltip kbd="⌥F12" :label="`${dock.front.name}'s terminals`">
      <button
        class="tool plain-button focusable"
        type="button"
        aria-controls="dock"
        :aria-expanded="isIn('terminal')"
        @click="dock.press('terminal')"
      >
        <Icon name="terminal" :size="14" />
        Terminal
      </button>
    </Tooltip>
    <Tooltip v-if="dock.canRun" :label="`What runs in ${dock.front.name}`">
      <button
        class="tool plain-button focusable"
        type="button"
        aria-controls="dock"
        :aria-expanded="isIn('run')"
        @click="dock.press('run')"
      >
        <span class="mark">
          <RunStatusMark v-if="status" dot :status="status" />
          <Icon v-else name="play" :size="14" />
        </span>
        Run
      </button>
    </Tooltip>
    <ErrorLine v-if="shell.refused.value && !dock.isOpen" :text="shell.refused.value" />
  </div>
</template>

<style scoped>
.strip {
  @apply flex min-w-0 flex-1 items-center gap-1 pl-2;
}

.tool {
  @apply inline-flex h-7 flex-none items-center gap-1.75 rounded-lg px-2.5 ink-text-meta text-ink-secondary transition-colors duration-instant ease-out;
}

.tool:hover {
  @apply bg-ink/5 text-ink;
}

.tool[aria-expanded="true"] {
  @apply bg-ink/10 text-ink;
}

.mark {
  @apply inline-flex size-3.5 flex-none items-center justify-center;
}
</style>

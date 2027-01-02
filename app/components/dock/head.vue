<script lang="ts" setup>
import { ErrorLine, IconButton, Tooltip } from "@cela/design";
import type { DockTool } from "~/stores/dock";

const HOLDS: Record<DockTool, string> = { git: "branches", run: "runs", terminal: "terminals" };

const dock = $dock();
const shell = useDockShell();
</script>

<template>
  <header class="head">
    <DockTabs
      :key="dock.tool"
      :label="`${dock.front.name}'s ${HOLDS[dock.tool]}`"
      :tabs="dock.tabs"
      @told="shell.tell"
    />
    <DockNew />
    <ErrorLine v-if="shell.refused.value" :text="shell.refused.value" />
    <Tooltip class="hide" :kbd="dock.tool === 'terminal' ? '⌥F12' : undefined" label="Hide">
      <IconButton icon="chevronDown" label="Hide the panel" size="sm" @click="dock.press(dock.tool)" />
    </Tooltip>
  </header>
</template>

<style scoped>
.head {
  @apply flex h-10 flex-none items-center gap-1 px-2;
}

.hide {
  @apply ml-auto flex-none;
}
</style>

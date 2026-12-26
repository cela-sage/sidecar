<script lang="ts" setup>
import { ErrorLine } from "@cela/design";
import type { DockTool } from "~/stores/dock";

const HOLDS: Record<DockTool, string> = { terminal: "terminals", run: "runs" };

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
  </header>
</template>

<style scoped>
.head {
  @apply flex h-10 flex-none items-center gap-1 px-2;
}
</style>

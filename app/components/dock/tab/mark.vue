<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { DockTab } from "~~/shared/types/dock";

const { tab } = defineProps<{ tab: DockTab }>();

const dock = $dock();
const shell = computed(() => (tab.task ? $agentShells().shellOf(tab) : undefined));
const row = computed(() => dock.sessionOf(tab));
</script>

<template>
  <span v-if="shell" class="mark">
    <OrgAgentIcon v-if="shell.face" :face="shell.face" :name="shell.agent" :role="shell.role" :size="14" />
    <span v-if="shell.isRunning" class="agent-live" role="img" aria-label="Running" />
  </span>
  <OrgAgentIcon v-else-if="row?.agent" :face="row.agent" :name="row.agent.name" :role="row.role" :size="14" />
  <Icon v-else-if="tab.kind === 'shell'" name="terminal" :size="14" />
  <RunStatusMark v-else-if="tab.kind === 'run'" :status="tab.status" />
</template>

<style scoped>
.mark {
  @apply inline-flex items-center gap-1.5;
}

.agent-live {
  @apply size-1.5 flex-none ink-breathe rounded-full bg-agent-violet;
}
</style>

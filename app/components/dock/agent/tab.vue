<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { DockTab } from "~~/shared/types/dock";

const { tab } = defineProps<{ tab: DockTab }>();

const shell = computed(() => $agentShells().shellOf(tab));
</script>

<template>
  <Tooltip v-if="shell" :label="`${shell.agent}'s shell, ${shell.task.command}`">
    <span class="agent-tab">
      <OrgAgentIcon
        v-if="shell.face"
        :born="shell.face.born"
        :icon="shell.face.icon"
        :name="shell.agent"
        :role="shell.role"
        :size="14"
      />
      <span v-if="shell.isRunning" class="live" role="img" aria-label="Running" />
      {{ tab.title }}
    </span>
  </Tooltip>
</template>

<style scoped>
.agent-tab {
  @apply inline-flex items-center gap-1.5;
}

.live {
  @apply size-1.5 flex-none breathe rounded-full bg-agent-violet;
}
</style>

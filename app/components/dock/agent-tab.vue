<script lang="ts" setup>
import type { DockTab } from "~~/shared/types/dock";

const { tab } = defineProps<{ tab: DockTab }>();

const shell = computed(() => $agentShells().shellOf(tab));
</script>

<template>
  <span v-if="shell" class="agent-tab" :data-tip="`${shell.agent}'s shell · ${shell.task.command}`">
    <OrgAgentIcon v-if="shell.face" :icon="shell.face.icon" :name="shell.agent" :size="14" />
    <span v-if="shell.isRunning" class="live" role="img" aria-label="Running" />
    {{ tab.title }}
  </span>
</template>

<style scoped>
.agent-tab {
  @apply inline-flex items-center gap-1.5;
}

.live {
  @apply size-1.5 flex-none breathe rounded-full bg-tint-violet;
}
</style>

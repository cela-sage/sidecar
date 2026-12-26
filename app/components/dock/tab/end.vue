<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { DockTab } from "~~/shared/types/dock";

const { tab } = defineProps<{ tab: DockTab }>();
const emit = defineEmits<{ told: [work: Promise<string | undefined>] }>();

const dock = $dock();
const runs = $runs();
const agents = $agentShells();

const agent = computed(() => (tab.task ? agents.shellOf(tab) : undefined));
const config = computed(() => runs.configOf(tab));
const name = computed(() => dock.labelOf(tab));
const isShown = computed(() => dock.shown?.id === tab.id);

const stop = async (): Promise<void> => {
  if (agent.value) await agents.stop(agent.value);
  else emit("told", runs.stop(tab));
};

const rerun = (): void => {
  if (config.value) emit("told", runs.start(tab.project, config.value));
};
</script>

<template>
  <span class="end">
    <Tooltip v-if="tab.status === 'running'" :label="agent ? `Stops ${agent.agent}'s ${name}` : `Stop ${name}`">
      <IconButton
        class="halt"
        :disabled="!!agent && agents.stopping.includes(agent.id)"
        icon="stop"
        :label="`Stop ${name}`"
        size="sm"
        @click="stop"
      />
    </Tooltip>
    <template v-else>
      <Tooltip v-if="config && isShown" :label="`Run ${name} again`">
        <IconButton icon="play" :label="`Run ${name} again`" size="sm" @click="rerun" />
      </Tooltip>
      <Tooltip :label="`Close ${name}`">
        <IconButton icon="x" :label="`Close ${name}`" size="sm" @click="emit('told', dock.close(tab))" />
      </Tooltip>
    </template>
  </span>
</template>

<style scoped>
.end {
  @apply inline-flex flex-none;
}

.halt {
  @apply text-danger;
}
</style>

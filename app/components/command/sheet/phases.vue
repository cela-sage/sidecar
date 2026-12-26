<script lang="ts" setup>
import type { RunAgent, RunPhase } from "~~/shared/types/conversation/background";

const {
  isLive = false,
  phases,
  sinceRead = 0,
} = defineProps<{
  isLive?: boolean;
  phases: RunPhase[];
  /** How much longer than its figures say whatever still runs has run. */
  sinceRead?: number;
}>();

const WORD: Record<RunAgent["state"], string> = { running: "Running", done: "Done", stopped: "Stopped" };

const countOf = ({ agents }: RunPhase): string => {
  const done = agents.filter((one) => one.state === "done").length;
  const running = agents.filter((one) => one.state === "running").length;
  const stopped = agents.filter((one) => one.state === "stopped").length;
  return [
    done || (!running && !stopped) ? `${done} done` : "",
    running ? `${running} running` : "",
    stopped ? `${stopped} stopped` : "",
  ]
    .filter(Boolean)
    .join(", ");
};

const shown = ({ agents }: RunPhase): RunAgent[] => (isLive ? agents.filter((one) => one.state !== "done") : agents);

const msOf = ({ ms = 0, state }: RunAgent): number => (state === "running" ? ms + sinceRead : ms);
const phaseMsOf = ({ agents, ms = 0 }: RunPhase): number =>
  agents.some((one) => one.state === "running") ? ms + sinceRead : ms;
</script>

<template>
  <div class="lines">
    <template v-for="phase in phases" :key="phase.title">
      <div class="phase">
        <span class="title">{{ phase.title }}</span>
        <span class="count">{{ countOf(phase) }}</span>
        <span v-if="phase.ms" class="when">{{ When.elapsed(phaseMsOf(phase)) }}</span>
      </div>
      <div v-for="(agent, at) in shown(phase)" :key="`${agent.label}${at}`" class="agent">
        <span
          class="dot"
          :aria-label="WORD[agent.state]"
          :class="{ 'ink-breathe': agent.state === 'running' }"
          :data-state="agent.state"
          role="img"
        />
        <span class="label">{{ agent.label }}</span>
        <span v-if="agent.ms && agent.state !== 'stopped'" class="when">{{ When.elapsed(msOf(agent)) }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.lines {
  @apply flex flex-col pt-0.5 pr-2 pb-2.5 pl-6.5;
}

.phase {
  @apply flex min-h-5.5 items-baseline gap-2;
}

.title {
  @apply flex-none ink-text-caption-strong;
}

.count {
  @apply min-w-0 flex-1 ink-text-caption text-ink-secondary;
}

.when {
  @apply flex-none ink-text-meta text-ink-secondary;
}

.agent {
  @apply flex min-h-5 items-center gap-2 pl-2.5;
}

.dot {
  @apply size-1.5 flex-none rounded-full bg-success;
}

.dot[data-state="running"] {
  @apply bg-invert;
}

.dot[data-state="stopped"] {
  @apply bg-line-strong;
}

.label {
  @apply min-w-0 flex-1 truncate ink-text-meta text-ink-secondary;
}
</style>

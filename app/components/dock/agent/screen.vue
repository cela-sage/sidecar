<script lang="ts" setup>
import { useIntervalFn } from "@vueuse/core";
import type { TaskOutput } from "~~/shared/types/conversation/background";
import type { AgentShellOf } from "~/stores/agent-shells";

const POLL_MS = 1000;
const LATE_READS = 3;

const { shell } = defineProps<{ shell: AgentShellOf }>();

const host = useTemplateRef<HTMLElement>("host");
const { term } = useDockTerminal({ host, isShown: () => true, isReadOnly: true });
let from = 0;
let isReading = false;
let lateReads = 0;

const read = async (): Promise<boolean> => {
  if (isReading || !term.value) return false;
  isReading = true;
  const url = `/api/sessions/${encodeURIComponent(shell.key)}/background/${encodeURIComponent(shell.task.id)}/output`;
  const got = await $fetch<TaskOutput>(url, { query: { from } }).catch(() => undefined);
  isReading = false;
  if (!got) return false;
  from = got.size;
  term.value.write(got.text.replace(/\r?\n/g, "\r\n"));
  if (!got.ending) return false;
  term.value.write(`\x1b[0m\r\n\x1b[2m${AgentShell.closingOf(got.ending, shell.agent)}\x1b[0m`);
  return true;
};

// The job's end can land before Claude Code writes the closing marker, so an ended shell is read a few more times.
const tick = async (): Promise<void> => {
  if (await read()) return pause();
  if (!shell.isRunning && ++lateReads > LATE_READS) pause();
};

const { pause, resume } = useIntervalFn(() => void tick(), POLL_MS, { immediate: false });

onMounted(() => {
  void tick();
  resume();
});
</script>

<template>
  <div class="screen">
    <div ref="host" class="host" />
  </div>
</template>

<style scoped>
.screen {
  @apply flex h-full min-h-0 flex-col overflow-hidden bg-surface px-4 py-2.5;
}

.host {
  @apply flex min-h-0 flex-1 flex-col justify-end font-mono;
}
</style>

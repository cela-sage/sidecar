<script lang="ts" setup>
import { useIntervalFn } from "@vueuse/core";
import type { TaskOutput } from "~~/shared/types/background";
import type { AgentShellOf } from "~/stores/agent-shells";

const POLL_MS = 1000;

const { shell } = defineProps<{ shell: AgentShellOf }>();

const host = useTemplateRef<HTMLElement>("host");
const { term } = useDockTerminal({ host, isShown: () => true, isReadOnly: true });
let from = 0;
let isReading = false;

const read = async (): Promise<void> => {
  if (isReading || !term.value) return;
  isReading = true;
  const url = `/api/sessions/${encodeURIComponent(shell.key)}/background/${encodeURIComponent(shell.task.id)}/output`;
  const got = await $fetch<TaskOutput>(url, { query: { from } }).catch(() => undefined);
  isReading = false;
  if (!got) return;
  from = got.size;
  term.value.write(got.text.replace(/\r?\n/g, "\r\n"));
  if (got.ending) term.value.write(`\x1b[0m\r\n\x1b[2m${AgentShell.closingOf(got.ending, shell.agent)}\x1b[0m`);
};

const tick = async (): Promise<void> => {
  await read();
  if (!shell.isRunning) pause();
};

const { pause, resume } = useIntervalFn(() => void tick(), POLL_MS, { immediate: false });

onMounted(() => {
  void tick();
  if (shell.isRunning) resume();
});

watch(
  () => shell.isRunning,
  (isRunning) => !isRunning && void tick(),
);
</script>

<template>
  <div class="screen">
    <div ref="host" class="host" />
  </div>
</template>

<style scoped>
.screen {
  @apply flex h-full min-h-0 flex-col overflow-hidden;
}

.host {
  @apply min-h-0 flex-1 bg-raised px-4 py-2.5 font-mono;
}
</style>

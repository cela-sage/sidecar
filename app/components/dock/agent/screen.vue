<script lang="ts" setup>
import type { AgentShellOf } from "~/stores/agent-shells";

const { shell } = defineProps<{ shell: AgentShellOf }>();

const host = useTemplateRef<HTMLElement>("host");
const { term } = useDockTerminal({ host, isShown: () => true, isReadOnly: true });
const { isPending: isReading, run: readOutput } = useAction(api.background.output);
const events = useEvents();
let from = 0;
let isDue = false;
let isOver = false;

const read = async (): Promise<void> => {
  const got = await readOutput({ from, id: shell.task.id, key: shell.key }).catch(() => undefined);
  if (!got || !term.value) return;
  from = got.size;
  term.value.write(got.text.replace(/\r?\n/g, "\r\n"));
  if (!got.ending) return;
  isOver = true;
  term.value.write(`\x1b[0m\r\n\x1b[2m${AgentShell.closingOf(got.ending, shell.agent)}\x1b[0m`);
};

const follow = async (): Promise<void> => {
  isDue = true;
  if (isReading.value) return;
  while (isDue && !isOver) {
    isDue = false;
    await read();
  }
};

events.on("output.changed", ({ data }) => {
  if (data.key === shell.key && data.id === shell.task.id) void follow();
});
events.onReady(follow);
onMounted(follow);
watch(() => shell.isRunning, follow);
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

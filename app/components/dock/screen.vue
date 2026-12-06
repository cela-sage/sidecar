<script lang="ts" setup>
import type { DockTab } from "~~/shared/types/dock";

const { isShown, tab } = defineProps<{ isShown: boolean; tab: DockTab }>();

type Link = "connecting" | "open" | "closed";
type Sent = { kind: "input"; data: string } | { kind: "resize"; cols: number; rows: number };

const host = useTemplateRef<HTMLElement>("host");
const link = ref<Link>("connecting");
const { term } = useDockTerminal({ host, isShown: () => isShown });
let socket: WebSocket | undefined;

const send = (message: Sent): void => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
};

onMounted(() => {
  const open = term.value;
  if (!open) return;
  socket = new WebSocket(TerminalPage.socketUrl(tab.id));
  socket.addEventListener("open", () => {
    link.value = "open";
    send({ kind: "resize", cols: open.cols, rows: open.rows });
  });
  socket.addEventListener("close", () => (link.value = "closed"));
  socket.addEventListener("message", (event: MessageEvent<string>) => open.write(event.data));
  open.onData((data) => send({ kind: "input", data }));
  open.onBinary((data) => send({ kind: "input", data }));
  open.onResize(({ cols, rows }) => send({ kind: "resize", cols, rows }));
});

onBeforeUnmount(() => socket?.close());
</script>

<template>
  <div v-show="isShown" class="screen" :data-link="link">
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

.screen[data-link="closed"] .host {
  @apply opacity-60;
}
</style>

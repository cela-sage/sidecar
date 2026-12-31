<script lang="ts" setup>
import type { DockTab } from "~~/shared/types/dock";

const { isShown, tab } = defineProps<{ isShown: boolean; tab: DockTab }>();

type Link = "connecting" | "open" | "closed";
type Sent = { kind: "input"; data: string } | { kind: "resize"; cols: number; rows: number };

const host = useTemplateRef<HTMLElement>("host");
const stage = useTemplateRef<HTMLElement>("stage");
const link = ref<Link>("connecting");
const lift = ref(0);
const { term } = useDockTerminal({ host, isShown: () => isShown });
let socket: WebSocket | undefined;

const send = (message: Sent): void => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
};

const type = (data: string): void => send({ kind: "input", data });
const asking = useDockAsk({ id: tab.id, send: type, term });
const isAsking = computed(() => !["idle", "checking"].includes(asking.phase.value.kind));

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
  open.onData((data) => {
    if (tab.kind !== "shell" || !asking.take(data)) type(data);
  });
  open.onBinary(type);
  open.onResize(({ cols, rows }) => send({ kind: "resize", cols, rows }));
});

onBeforeUnmount(() => socket?.close());
</script>

<template>
  <div v-show="isShown" class="screen" :data-link="link">
    <div ref="stage" class="stage" :style="{ transform: lift ? `translateY(-${lift}px)` : undefined }">
      <div ref="host" class="host" />
      <DockAsk v-if="isAsking" :asking="asking" :stage="stage ?? undefined" :term="term" @lift="lift = $event" />
    </div>
  </div>
</template>

<style scoped>
.screen {
  @apply flex h-full min-h-0 flex-col overflow-hidden bg-surface px-4 py-2.5;
}

.stage {
  @apply relative flex min-h-0 flex-1 flex-col font-mono transition-transform duration-quick ease-out;
}

.host {
  @apply flex min-h-0 flex-1 flex-col justify-end;
}

.screen[data-link="closed"] .host {
  @apply opacity-60;
}
</style>

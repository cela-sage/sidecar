<script lang="ts" setup>
import type { DockTab } from "~~/shared/types/dock";

const { isShown, tab } = defineProps<{ isShown: boolean; tab: DockTab }>();

const host = useTemplateRef<HTMLElement>("host");
const stage = useTemplateRef<HTMLElement>("stage");
const lift = ref(0);
const { term } = useDockTerminal({ host, isShown: () => isShown });
const { link, type } = useTerminalLink({
  path: `/api/dock/${encodeURIComponent(tab.id)}`,
  take: (data) => tab.kind === "shell" && asking.take(data),
  term,
});
const asking = useDockAsk({ id: tab.id, send: type, term });
const { leave, lit, pinned, point } = useDockBand({
  commands: useDockCommands(term),
  stage: () => stage.value ?? undefined,
  term,
});
const isAsking = computed(() => !["idle", "checking"].includes(asking.phase.value.kind));
</script>

<template>
  <div v-show="isShown" class="screen" :data-link="link">
    <div
      ref="stage"
      class="stage"
      :style="{ transform: lift ? `translateY(-${lift}px)` : undefined }"
      @pointerleave="leave"
      @pointermove="point"
    >
      <div ref="host" class="host" />
      <DockCommand v-if="!isAsking" :lit="lit" :pinned="pinned" />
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

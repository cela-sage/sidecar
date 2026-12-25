<script lang="ts" setup>
import { Button } from "@cela/design";
import { useTimeoutFn } from "@vueuse/core";

const ANSWERS_WITHIN_MS = 10_000;

const { startServer } = sidecarShell();
const hasFailed = ref(false);
const { start: expect } = useTimeoutFn(() => (hasFailed.value = true), ANSWERS_WITHIN_MS, { immediate: false });

const words = computed(() => {
  if (!startServer)
    return {
      title: "Reconnecting",
      hint: "Sidecar's server isn't answering, so this keeps trying. If it stays like this, quit Sidecar and open it again.",
    };
  if (hasFailed.value)
    return {
      title: "Sidecar's server didn't start",
      hint: "It stopped and didn't come back by itself. Your agents and chats are safe on this Mac.",
    };
  return {
    title: "Starting Sidecar again",
    hint: "Its server stopped, so Sidecar starts it by itself. This takes a few seconds.",
  };
});

const start = async (isAsked: boolean): Promise<void> => {
  hasFailed.value = false;
  if (await startServer?.(isAsked)) expect();
  else hasFailed.value = true;
};
onMounted(() => void start(false));
</script>

<template>
  <main class="stage" data-region="reconnecting" role="alert">
    <div class="lead">
      <h1 class="title" :data-waits="!startServer || !hasFailed">{{ words.title }}</h1>
      <p class="hint">{{ words.hint }}</p>
      <Button v-if="startServer && hasFailed" class="again" @click="start(true)">Start it again</Button>
    </div>
  </main>
</template>

<style scoped>
.stage {
  @apply absolute inset-0 grid place-items-center p-(--gutter);
}

.lead {
  @apply flex max-w-110 flex-col gap-2 text-center;
}

.title {
  @apply m-0 ink-text-title font-medium text-ink;
}

.title[data-waits="true"] {
  @apply ink-breathe;
}

.hint {
  @apply m-0 ink-text-body text-pretty text-ink-secondary;
}

.again {
  @apply mt-3 self-center;
}
</style>

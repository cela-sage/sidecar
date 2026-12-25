<script lang="ts" setup>
import { Button } from "@cela/design";

const search = $search();

const state = computed(() => search.answer?.state);
const mbOf = (bytes: number): string => (bytes / 1e6).toFixed(0);

const band = computed(() => {
  const now = state.value;
  if (!now || now.phase === "ready") return undefined;
  if (now.phase === "failed")
    return {
      title: "Search by meaning is off.",
      meta: "",
      text: "The model could not be fetched, so this search runs on words alone.",
      isRetry: true,
    };
  if (now.phase === "model") {
    const meta = now.total ? ` · ${mbOf(now.loaded)} of ${mbOf(now.total)} MB.` : "";
    return {
      title: "Getting the search model",
      meta,
      text: "Words work now, meaning follows.",
      done: now.total ? now.loaded / now.total : 0,
    };
  }
  return {
    title: "Reading your history",
    meta: ` · ${now.done.toLocaleString()} of ${now.total.toLocaleString()}.`,
    text: "Words work now, meaning is still filling in.",
    done: now.total ? now.done / now.total : 0,
  };
});
</script>

<template>
  <div v-if="band" class="band" role="status">
    <span v-if="!band.isRetry" aria-hidden="true" class="dot ink-breathe" />
    <span class="band-text">
      <span class="band-title">{{ band.title }}</span>
      <span>{{ band.meta }} {{ band.text }}</span>
    </span>
    <Button v-if="band.isRetry" size="sm" variant="secondary" @click="search.retry()">Retry</Button>
    <span
      v-if="!band.isRetry"
      aria-hidden="true"
      class="progress"
      :style="{ transform: `scaleX(${band.done ?? 0})` }"
    />
  </div>
</template>

<style scoped>
.band {
  @apply relative box-border flex min-h-9 flex-none items-center gap-2.25 border-b border-b-line px-3.5 py-2;
}

.band-text {
  @apply min-w-0 flex-1 ink-text-caption leading-snug text-pretty text-ink-secondary;
}

.band-title {
  @apply font-medium text-ink;
}

.dot {
  @apply block size-1.5 flex-none rounded-full bg-ink-tertiary;
}

.progress {
  @apply absolute right-0 -bottom-px left-0 h-0.5 origin-left bg-invert;
}
</style>

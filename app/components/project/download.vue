<script lang="ts" setup>
const { status } = $setup();
const done = computed(() => ClaudeProgress.doneOf(status.download));
</script>

<template>
  <div aria-live="off">
    <div class="name">
      <span>{{ ["Claude Code", status.download?.version].filter(Boolean).join(" ") }}</span>
      <span class="from">{{ status.download?.from }}</span>
    </div>
    <div class="line">{{ ClaudeProgress.lineOf(status.download) }}</div>
    <div
      aria-label="Downloading Claude Code"
      aria-valuemax="100"
      aria-valuemin="0"
      :aria-valuenow="Math.round(done * 100)"
      class="track"
      role="progressbar"
    >
      <div class="fill" :style="{ transform: `scaleX(${done})` }" />
    </div>
  </div>
</template>

<style scoped>
.name {
  @apply flex items-baseline justify-between gap-4 whitespace-nowrap;
}

.from {
  @apply text-base font-normal tracking-normal text-ink-tertiary;
}

.line {
  @apply text-lg leading-7 font-normal tracking-normal text-ink-secondary tabular-nums;
}

.track {
  @apply mt-2.5 mb-2 h-1 overflow-hidden rounded-full bg-line;
}

.fill {
  @apply h-full origin-left rounded-full bg-invert transition-transform duration-slow ease-out motion-reduce:transition-none;
}
</style>

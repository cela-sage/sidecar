<script lang="ts" setup>
const { status } = $setup();
</script>

<template>
  <div aria-live="off">
    <div class="name">
      <span>{{ ["Claude Code", status.download?.version].filter(Boolean).join(" ") }}</span>
      <span class="from">{{ status.download?.from }}</span>
    </div>
    <div class="line">{{ ClaudeProgress.lineOf(status.download) }}</div>
    <ProgressBar class="bar" label="Downloading Claude Code" :share="Downloads.doneOf(status.download)" />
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

.bar {
  @apply mt-2.5 mb-2;
}
</style>

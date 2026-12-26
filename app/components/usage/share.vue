<script lang="ts" setup>
const { label, part, share } = defineProps<{ label: string; part?: number; share: number }>();
</script>

<template>
  <span class="used" :data-use="Plan.useOf(share)">
    <ProgressBar class="bar" :label="label" :share="share" />
    <span class="percent">{{ Plan.usedOf(share, part) }}</span>
  </span>
</template>

<style scoped>
.used {
  @apply inline-flex flex-none items-center gap-2 tabular-nums usage-heat;
}

.bar {
  @apply h-1 w-9;
}

.percent {
  @apply text-(--heat);
}
</style>

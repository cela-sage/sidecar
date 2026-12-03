<script lang="ts" setup>
import { StatusBar } from "@cela/design";
import { useNow } from "@vueuse/core";

const usage = $usage();
const now = useNow({ interval: 30_000 });

const weekly = computed(() => Usage.rows(usage.limits, now.value.getTime()).find((row) => row.kind === "seven_day"));
</script>

<template>
  <StatusBar class="status" data-region="status-line" :usage="weekly?.percent" :usage-tip="weekly && Usage.tip(weekly)">
    <ChromeMore />
  </StatusBar>
</template>

<style scoped>
.status {
  @apply col-span-full min-w-0;
}
</style>

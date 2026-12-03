<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import { useNow } from "@vueuse/core";

const usage = $usage();
const now = useNow({ interval: 30_000 });

const weekly = computed(() => Usage.rows(usage.limits, now.value.getTime()).find((row) => row.kind === "seven_day"));
const percent = computed(() => Math.max(0, Math.min(100, Math.round(weekly.value?.percent ?? 0))));
</script>

<!-- StatusBar's own markup, because its usage needs the tooltip with the window and its reset. -->
<template>
  <footer class="ink-statusbar status" data-region="status-line">
    <ChromeMore />
    <span class="ink-statusbar__gap" />
    <Tooltip v-if="weekly" :label="Usage.tip(weekly)" side="top">
      <span class="ink-statusbar__usage">
        <span>Weekly usage</span>
        <span
          aria-label="Weekly usage"
          aria-valuemax="100"
          aria-valuemin="0"
          :aria-valuenow="percent"
          class="ink-statusbar__bar"
          role="progressbar"
        >
          <span :style="{ width: `${percent}%` }" />
        </span>
        <span class="ink-statusbar__value">{{ percent }}%</span>
      </span>
    </Tooltip>
  </footer>
</template>

<style scoped>
.status {
  @apply col-span-full min-w-0;
}
</style>

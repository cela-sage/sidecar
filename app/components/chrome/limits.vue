<script lang="ts" setup>
import { StatusBar } from "@cela/design";
import { useNow } from "@vueuse/core";

const usage = $usage();
const now = useNow({ interval: 30_000 });
const rows = computed(() => Usage.rows(usage.limits, now.value.getTime()));
</script>

<template>
  <div v-if="rows.length" aria-label="Your Claude plan" class="strip" data-region="limits" role="group">
    <StatusBar
      v-for="row in rows"
      :key="row.kind"
      class="limit"
      role="none"
      :usage="row.percent"
      :usage-label="row.name"
      :usage-tip="Usage.tip(row, now.getTime())"
    />
  </div>
</template>

<style scoped>
.strip {
  @apply flex items-center justify-end gap-4 px-3;
}

.strip > .limit {
  @apply w-auto flex-none px-0;
}
</style>

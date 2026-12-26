<script lang="ts" setup>
import type { DockTab } from "~~/shared/types/dock";

const { tab } = defineProps<{ tab: DockTab }>();

const dock = $dock();
const row = computed(() => dock.sessionOf(tab));
</script>

<template>
  <span class="session-tab">
    <OrgAgentIcon v-if="row?.agent" :face="row.agent" :name="row.agent.name" :role="row.role" :size="14" />
    <span class="title">{{ dock.labelOf(tab) }}</span>
  </span>
</template>

<style scoped>
.session-tab {
  @apply inline-flex items-center gap-1.5;
}

.title {
  @apply max-w-40 truncate;
}
</style>

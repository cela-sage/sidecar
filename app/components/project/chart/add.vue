<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { ChartPlaces, DraftDomain } from "~/utils/project";

const {
  at = -1,
  density,
  domain,
  isTyping = false,
} = defineProps<{ density: ChartPlaces["density"]; domain: DraftDomain; at?: number; isTyping?: boolean }>();
const emit = defineEmits<{ named: [] }>();

const chart = $projectChart();
</script>

<template>
  <div>
    <div v-if="isTyping" class="typing">
      <span class="hash" aria-hidden="true">#</span>
      <ProjectChartField :label="`A new team in ${domain.name}`" @done="emit('named')" />
    </div>
    <button
      v-else
      class="add ink-cue ink-in plain-button focusable"
      :aria-label="`Add a team to ${domain.name}`"
      :data-add="domain.id"
      :data-density="density"
      :style="{ '--at': at }"
      type="button"
      @click="chart.startTeam(domain.id)"
    >
      <Icon v-if="density !== 'tight'" name="plus" />Add a team
    </button>
  </div>
</template>

<style scoped>
.add {
  @apply flex size-full items-center gap-2 overflow-hidden rounded-md pl-2 ink-text-small whitespace-nowrap text-ink-tertiary transition-colors duration-quick ease-out hover:bg-surface-raised hover:text-ink;
}

.add[data-density="tight"] {
  @apply pl-1.5;
}

.typing {
  @apply relative flex size-full items-center gap-2 rounded-md bg-surface-raised pr-2 pl-2.5 ink-text-body;
}

.typing :deep(input) {
  @apply flex-1;
}

.typing :deep(.note) {
  @apply absolute top-full left-7.5;
}

.hash {
  @apply w-3 flex-none text-center text-ink-tertiary;
}
</style>

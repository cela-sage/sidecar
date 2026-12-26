<script lang="ts" setup>
import { Tooltip } from "@cela/design";
const {
  isLabelled = false,
  tip,
  what = "folders",
} = defineProps<{ isLabelled?: boolean; tip?: string; what?: string }>();

const { flow } = $project();
const canPick = ShellPicks.canPick();

const shownTip = computed(() => {
  if (canPick) return tip;
  return isLabelled ? flow.updateHint : flow.staleTip(what);
});
</script>

<template>
  <Tooltip :label="shownTip ?? ''" :open="shownTip ? undefined : false">
    <span class="gate" :data-off="!canPick"><slot /></span>
  </Tooltip>
</template>

<style scoped>
.gate {
  @apply block min-w-0 flex-auto;
}

.gate[data-off="true"] {
  @apply cursor-not-allowed;
}

.gate[data-off="true"] :deep(button) {
  @apply pointer-events-none;
}
</style>

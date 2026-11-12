<script lang="ts" setup>
const {
  isLabelled = false,
  tip,
  what = "folders",
} = defineProps<{ isLabelled?: boolean; tip?: string; what?: string }>();

const flow = $projectFlow();
const canPick = ShellPicks.canPick();

const shownTip = computed(() => {
  if (canPick) return tip;
  return isLabelled ? flow.updateHint : flow.staleTip(what);
});
</script>

<template>
  <span class="gate" :data-off="!canPick" :data-tip="shownTip"><slot /></span>
</template>

<style scoped>
.gate {
  @apply block flex-none;
}

.gate[data-off="true"] {
  @apply cursor-not-allowed;
}

.gate[data-off="true"] :deep(button) {
  @apply pointer-events-none;
}
</style>

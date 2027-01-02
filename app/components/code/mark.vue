<script lang="ts" setup>
import { Tooltip } from "@cela/design";

const { mark } = defineProps<{ mark: CodeMark }>();

const label = computed(() => {
  const { agent, isYours, version } = mark;
  if (isYours) return "You changed it";
  return `Changed by ${agent?.face.name ?? (version.kind === "branch" ? version.name : "another branch")}`;
});
</script>

<template>
  <Tooltip :label="label">
    <CodeFace v-if="mark.agent" :agent="mark.agent" />
    <span v-else class="dot" :data-yours="mark.isYours" />
  </Tooltip>
</template>

<style scoped>
.dot {
  @apply mx-1 block size-2 rounded-full bg-ink-disabled;
}

.dot[data-yours="true"] {
  @apply border-2 border-ink-secondary bg-transparent;
}
</style>

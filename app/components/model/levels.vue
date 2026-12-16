<script lang="ts" setup>
import { MenuLabel, Tooltip } from "@cela/design";

const { current, running } = defineProps<{ current?: string; running?: string }>();

defineEmits<{ pick: [level: string] }>();
</script>

<template>
  <MenuLabel>{{ SessionModels.takesEffort(current) ? "Effort" : "Effort, not on this model" }}</MenuLabel>
  <div class="levels" role="radiogroup" aria-label="Effort">
    <Tooltip v-for="one in SessionModels.efforts" :key="one.id" :label="SessionModels.tipOf(one, current)">
      <button
        class="level plain-button focusable"
        :aria-checked="one.id === running"
        :aria-disabled="SessionModels.lacks(one.id, current)"
        role="radio"
        type="button"
        @click="$emit('pick', one.id)"
      >
        {{ one.short }}
      </button>
    </Tooltip>
  </div>
</template>

<style scoped>
.levels {
  @apply mx-1 mt-0.5 mb-1.5 grid grid-cols-5 gap-0.5;
}

.level {
  @apply h-7 w-full min-w-0 rounded-full border-0 bg-transparent ink-text-caption font-medium text-ink-secondary transition-colors duration-quick ease-out;
}

.level:hover {
  @apply text-ink;
}

.level[aria-checked="true"] {
  @apply bg-surface text-ink;
}

.level:not([aria-checked="true"]):hover {
  @apply bg-line;
}

.level[aria-disabled="true"] {
  @apply text-ink-secondary opacity-45;
}
</style>

<script lang="ts" setup>
import { MenuItem, MenuLabel } from "@cela/design";

const { current, running } = defineProps<{ current?: string; running?: string }>();

defineEmits<{ pick: [level: string] }>();
</script>

<template>
  <MenuLabel>{{ SessionModels.takesEffort(current) ? "Effort" : "Effort, not on this model" }}</MenuLabel>
  <MenuItem
    v-for="one in SessionModels.efforts"
    :key="one.id"
    :checked="one.id === running"
    :disabled="SessionModels.lacks(one.id, current)"
    radio
    @click="$emit('pick', one.id)"
  >
    {{ one.name }}
    <template #end>
      <span class="note">{{ SessionModels.noteOf(one, current) }}</span>
    </template>
  </MenuItem>
</template>

<style scoped>
.note {
  @apply flex-none ink-text-caption text-ink-tertiary;
}
</style>

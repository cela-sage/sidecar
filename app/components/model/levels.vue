<script lang="ts" setup>
import { MenuItem, MenuLabel, Tooltip } from "@cela/design";

const { current, running } = defineProps<{ current?: string; running?: string }>();

defineEmits<{ pick: [level: string] }>();
</script>

<template>
  <MenuLabel>{{ SessionModels.takesEffort(current) ? "Effort" : "Effort, not on this model" }}</MenuLabel>
  <Tooltip v-for="one in SessionModels.efforts" :key="one.id" :label="SessionModels.tipOf(one, current)" side="right">
    <MenuItem
      :checked="one.id === running"
      :disabled="SessionModels.lacks(one.id, current)"
      radio
      @click="$emit('pick', one.id)"
    >
      {{ one.name }}
    </MenuItem>
  </Tooltip>
</template>

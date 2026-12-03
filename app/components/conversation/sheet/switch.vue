<script lang="ts" setup>
import { Switch, Tooltip } from "@cela/design";

const {
  isOn,
  isLocked = false,
  label,
  tip,
} = defineProps<{ isOn: boolean; isLocked?: boolean; label: string; tip?: string }>();

const emit = defineEmits<{ flip: [] }>();
</script>

<template>
  <Tooltip :label="tip ?? ''" :open="tip ? undefined : false">
    <Switch
      :aria-label="label"
      :disabled="isLocked"
      :model-value="isOn"
      @click.stop
      @update:model-value="emit('flip')"
    />
  </Tooltip>
</template>

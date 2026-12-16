<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { icon, isDisabled = false, name } = defineProps<{ icon?: string; isDisabled?: boolean; name: string }>();
const emit = defineEmits<{ pick: [icon: string] }>();
</script>

<template>
  <Popover align="start" width="w-60">
    <template #trigger>
      <Tooltip label="Change its icon">
        <IconButton :disabled="isDisabled" :icon="NameIcon.pick({ icon, name })" :label="`The icon of ${name}`" />
      </Tooltip>
    </template>
    <template #default="{ close }">
      <ProjectIconPick :icon="icon" @pick="(emit('pick', $event), close())" />
    </template>
  </Popover>
</template>

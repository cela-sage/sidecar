<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const { icon, isDisabled = false, name } = defineProps<{ icon?: string; isDisabled?: boolean; name: string }>();
const emit = defineEmits<{ pick: [icon: string] }>();
</script>

<template>
  <Popover align="start" width="w-60">
    <template #trigger>
      <Tooltip label="Change its icon">
        <button
          class="domain-icon plain-button focusable"
          type="button"
          :aria-label="`The icon of ${name}`"
          :disabled="isDisabled"
        >
          <Icon :name="NameIcon.pick({ icon, name })" :size="16" />
        </button>
      </Tooltip>
    </template>
    <template #default="{ close }">
      <ProjectIconPick :icon="icon" @pick="(emit('pick', $event), close())" />
    </template>
  </Popover>
</template>

<style scoped>
.domain-icon {
  @apply inline-flex size-8 flex-none items-center justify-center rounded-lg border border-line bg-surface-raised text-ink-secondary;
}
</style>

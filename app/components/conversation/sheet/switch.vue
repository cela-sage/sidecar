<script lang="ts" setup>
const {
  isOn,
  isLocked = false,
  label,
  tip,
} = defineProps<{ isOn: boolean; isLocked?: boolean; label: string; tip?: string }>();

const emit = defineEmits<{ flip: [] }>();
</script>

<template>
  <button
    class="switch plain-button focusable"
    :aria-checked="isOn"
    :aria-disabled="isLocked"
    :aria-label="label"
    :data-tip="tip"
    role="switch"
    type="button"
    @click.stop="isLocked || emit('flip')"
  >
    <span class="knob" aria-hidden="true" />
  </button>
</template>

<style scoped>
.switch {
  @apply inline-flex h-4.5 w-7.5 flex-none items-center justify-start rounded-full border-0 bg-border-strong p-0.5;
}

.switch[aria-checked="true"] {
  @apply justify-end bg-primary;
}

.switch[aria-disabled="true"] {
  @apply opacity-50;
}

.knob {
  @apply size-3.5 rounded-full bg-raised shadow-sm;
}
</style>

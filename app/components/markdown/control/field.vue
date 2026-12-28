<script lang="ts" setup>
const { label, name, text } = defineProps<{ label: string; name: string; text: string }>();

const id = useId();
const { isHeld, value } = usePartControl(() => ({ kind: "field", label, name, value: text.trim() }));
</script>

<template>
  <div class="part">
    <label class="label" :for="id">{{ label }}</label>
    <textarea :id="id" v-model="value" class="field" :readonly="isHeld" rows="1" />
  </div>
</template>

<style scoped>
.part {
  @apply flex w-102 max-w-full flex-col gap-1.5 pt-0.5;
}

.label {
  @apply ink-text-small-strong;
}

.field {
  @apply field-sizing-content max-h-60 min-h-16 w-full resize-none scrollbar-thin rounded-lg border-0 bg-surface px-3 py-2.5 ink-text-body text-ink outline-none;
}

.field:focus-visible {
  @apply outline-2 outline-offset-2 outline-focus-ring;
}

.field:read-only {
  @apply cursor-default text-ink-secondary;
}
</style>

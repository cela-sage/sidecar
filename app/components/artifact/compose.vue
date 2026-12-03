<script lang="ts" setup>
const { disabled = false, placeholder = "Reply…" } = defineProps<{
  disabled?: boolean;
  placeholder?: string;
}>();

const emit = defineEmits<{ save: [text: string] }>();

const draft = defineModel<string>({ default: "" });
const box = ref<HTMLTextAreaElement>();

const submit = (): void => {
  const text = draft.value.trim();
  if (!text || disabled) return;
  emit("save", text);
};

const onKey = (event: KeyboardEvent): void => {
  if (event.key !== "Enter" || event.shiftKey) return;
  event.preventDefault();
  submit();
};

defineExpose({ focus: (): void => box.value?.focus() });
</script>

<template>
  <div class="compose" data-region="read-compose">
    <textarea
      ref="box"
      v-model="draft"
      class="field"
      :disabled="disabled"
      :placeholder="placeholder"
      rows="2"
      @keydown="onKey"
    />
  </div>
</template>

<style scoped>
.compose {
  @apply flex flex-col gap-2;
}

.field {
  @apply m-0 box-border max-h-40 min-h-13 w-full resize-none rounded-lg border-0 bg-[var(--ink-fill,var(--surface-raised))] px-3 py-2 ink-text-small text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:text-ink-disabled;
  field-sizing: content;
}
</style>

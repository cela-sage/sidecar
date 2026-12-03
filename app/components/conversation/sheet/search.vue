<script lang="ts" setup>
import { TextField } from "@cela/design";

const { placeholder } = defineProps<{ placeholder: string }>();
const query = defineModel<string>({ required: true });

const box = useTemplateRef<HTMLElement>("box");

onMounted(() => box.value?.querySelector("input")?.focus());

const focus = (): void => box.value?.querySelector("input")?.focus();

defineExpose({ focus });
</script>

<template>
  <div ref="box" class="search">
    <TextField
      v-model="query"
      :aria-label="placeholder"
      icon="search"
      :placeholder="placeholder"
      spellcheck="false"
      type="search"
    />
    <span v-if="$slots.default" class="count"><slot /></span>
  </div>
</template>

<style scoped>
.search {
  @apply relative;
}

.search :deep(.ink-field) {
  @apply max-w-none;
}

.search :deep(.ink-input) {
  @apply pr-16;
}

.count {
  @apply absolute top-1/2 right-2.5 -translate-y-1/2 ink-text-caption font-mono text-ink-tertiary;
}
</style>

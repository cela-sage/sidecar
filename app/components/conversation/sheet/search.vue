<script lang="ts" setup>
import { Search } from "@lucide/vue";

const { placeholder } = defineProps<{ placeholder: string }>();
const query = defineModel<string>({ required: true });

const box = useTemplateRef<HTMLElement>("box");

onMounted(() => box.value?.querySelector("input")?.focus());

const focus = (): void => box.value?.querySelector("input")?.focus();

defineExpose({ focus });
</script>

<template>
  <div ref="box" class="search">
    <UiTextInput v-model="query" :aria-label="placeholder" :placeholder="placeholder" spellcheck="false" type="search">
      <template #leading><UiIcon class="icon" :icon="Search" size="xs" /></template>
    </UiTextInput>
    <span v-if="$slots.default" class="count"><slot /></span>
  </div>
</template>

<style scoped>
.search {
  @apply relative;
}

.search :deep(.text-input-shell[data-variant="field"]) {
  @apply h-8 rounded-md border-line-strong bg-surface py-0 pr-16 pl-2.5;
}

.icon {
  @apply flex-none text-ink-secondary;
}

.count {
  @apply absolute top-1/2 right-2.5 -translate-y-1/2 font-mono ink-text-caption text-ink-tertiary;
}
</style>

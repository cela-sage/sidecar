<script lang="ts" setup>
import { Select, Tabs } from "@cela/design";
import { Figures } from "~~/shared/utils/figure";

const {
  label,
  name,
  text,
  value: first,
} = defineProps<{
  label?: string;
  name: string;
  text: string;
  value?: string;
}>();

const LINE = { chars: 36, options: 5 };

const options = computed(() => Figures.itemsOf(text) ?? []);
const isShort = computed(() => options.value.length <= LINE.options && options.value.join("").length <= LINE.chars);
const { isHeld, value } = usePartControl(() => ({
  kind: "choice",
  name,
  options: options.value,
  value: first ?? options.value[0] ?? "",
  ...filled({ label }),
}));
</script>

<template>
  <div class="part" :data-short="isShort" :inert="isHeld">
    <span v-if="label" class="label">{{ label }}</span>
    <Tabs
      v-if="isShort"
      v-model="value"
      class="options"
      :label="label ?? name"
      :tabs="options.map((one) => ({ id: one, label: one }))"
    />
    <Select v-else v-model="value" :aria-label="label ?? name" :options="options" />
  </div>
</template>

<style scoped>
.part {
  @apply flex w-102 max-w-full flex-col gap-1.5;
}

.part[data-short="true"] {
  @apply flex-row items-center justify-between gap-4;
}

.label {
  @apply flex-none ink-text-small-strong;
}

.options:first-child {
  @apply -ml-2.5;
}

.part[inert] .options {
  @apply opacity-72;
}
</style>

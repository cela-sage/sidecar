<script lang="ts" setup>
const {
  label,
  max,
  min,
  name,
  step = 1,
  unit = "",
  value: first,
} = defineProps<{
  label: string;
  max: number;
  min: number;
  name: string;
  step?: number;
  unit?: string;
  value?: number;
}>();

const id = useId();
const { isHeld, value } = usePartControl(() => ({
  kind: "slider",
  label,
  max,
  min,
  name,
  step,
  value: String(first ?? min),
  ...filled({ unit }),
}));
</script>

<template>
  <div class="part">
    <span class="head">
      <label class="label" :for="id">{{ label }}</label>
      <output class="now" :for="id">{{ value }} {{ unit }}</output>
    </span>
    <input :id="id" v-model="value" class="slide" :disabled="isHeld" :max="max" :min="min" :step="step" type="range" />
  </div>
</template>

<style scoped>
.part {
  @apply flex w-102 max-w-full flex-col gap-1.5;
}

.head {
  @apply flex items-baseline justify-between gap-4 ink-text-small-strong;
}

.now {
  @apply text-ink-secondary tabular-nums;
}

.slide {
  @apply m-0 w-full accent-ink;
}

.slide:focus-visible {
  @apply rounded-full outline-2 outline-offset-2 outline-focus-ring;
}
</style>

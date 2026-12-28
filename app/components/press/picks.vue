<script lang="ts" setup>
import { Button } from "@cela/design";
import { partition } from "es-toolkit";
import type { PressPick } from "~/utils/press";

const {
  isBusy = false,
  isPlain = false,
  label,
  picks,
} = defineProps<{
  isBusy?: boolean;
  isPlain?: boolean;
  label: string;
  picks: PressPick[];
}>();
const emit = defineEmits<{ pick: [pick: PressPick, from: Element] }>();

const isStacked = computed(() => PressChoices.isStacked(picks));
const shown = computed(() => {
  const [advised, others] = partition(picks, ({ tone }) => !!tone);
  const [refusals, rest] = partition(others, ({ act }) => act === "no");
  return isStacked.value || isPlain ? [...advised, ...rest, ...refusals] : [...others, ...advised];
});

const pick = (one: PressPick, { currentTarget }: MouseEvent): void => {
  if (currentTarget instanceof Element) emit("pick", one, currentTarget);
};
</script>

<template>
  <div :aria-label="label" class="picks" data-slides :data-plain="isPlain" :data-stacked="isStacked" role="group">
    <slot />
    <Button
      v-for="one in shown"
      :key="one.label"
      :disabled="isBusy"
      size="lg"
      :variant="one.tone ?? 'secondary'"
      @click="pick(one, $event)"
    >
      <span class="words">
        {{ one.label }}
        <span v-if="one.detail" class="detail">{{ one.detail }}</span>
      </span>
    </Button>
  </div>
</template>

<style scoped>
.picks {
  @apply flex max-w-full flex-wrap justify-end gap-1.5 self-end;
}

.picks[data-stacked="true"] {
  @apply flex-col items-end gap-0.75;
}

.picks[data-plain="true"] {
  @apply items-start justify-start self-start;
}

.picks :deep(.ink-btn) {
  @apply h-auto min-h-10.5 max-w-full py-2.25 whitespace-normal;
}

.words {
  @apply flex flex-col text-left wrap-anywhere;
}

.detail {
  @apply ink-text-small opacity-72;
}
</style>

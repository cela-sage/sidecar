<script lang="ts" setup>
import type { PressStamp } from "~~/shared/utils/press/index.ts";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "question" ? press.card : undefined));
const { kickerOf, lookOf, outcome, send } = usePressCard(() => press);
const picks = computed(() => PressChoices.ofOptions((card.value?.options ?? []).map((label) => ({ label }))));
</script>

<template>
  <PressCard
    v-if="card"
    v-bind="lookOf(outcome)"
    :label="kickerOf('asks')"
    :picks="picks"
    :title="card.question"
    @pick="send"
  />
  <slot v-else />
</template>

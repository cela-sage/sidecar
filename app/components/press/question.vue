<script lang="ts" setup>
import type { PressStamp } from "~~/shared/utils/press/index.ts";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "question" ? press.card : undefined));
const { face, kickerOf, lookOf, outcome, pressing, send } = usePressCard(() => press);
</script>

<template>
  <PressCard v-if="card" v-bind="lookOf(outcome)" :face="face" :label="kickerOf('asks')" :title="card.question">
    <PressOptions :options="card.options" :picked="pressing?.pick" @pick="send({ act: 'go', pick: $event })" />
  </PressCard>
  <slot v-else />
</template>

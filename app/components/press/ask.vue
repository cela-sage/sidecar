<script lang="ts" setup>
import { PressSays, type PressStamp } from "~~/shared/utils/press/index.ts";
import type { PressPick } from "~/utils/press";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "ask" ? press.card : undefined));
const { kickerOf, lookOf, outcome, send } = usePressCard(() => press);
const picks = computed((): PressPick[] =>
  card.value
    ? [
        { act: "no", label: PressSays.NO },
        { act: "go", label: card.value.action, tone: card.value.isDanger ? "danger" : "primary" },
      ]
    : [],
);
</script>

<template>
  <PressCard
    v-if="card"
    v-bind="lookOf(outcome)"
    :label="kickerOf('asks')"
    :line="card.reason"
    :picks="picks"
    :risk="card.risk"
    :title="card.title"
    @pick="send"
  />
  <slot v-else />
</template>

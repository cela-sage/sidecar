<script lang="ts" setup>
import type { PressStamp } from "~~/shared/utils/press/index.ts";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "ask" ? press.card : undefined));
const { face, kickerOf, lookOf, outcome, send } = usePressCard(() => press);
</script>

<template>
  <PressCard
    v-if="card"
    v-bind="lookOf(outcome)"
    :error="PressWorlds.failedOf(outcome, 'Not sent.')"
    :face="face"
    :go="card.action"
    :is-danger="card.isDanger"
    :label="kickerOf('asks')"
    :line="card.reason"
    :risk="card.risk"
    :title="card.title"
    @go="send({ act: 'go' })"
    @no="send({ act: 'no' })"
  />
  <slot v-else />
</template>

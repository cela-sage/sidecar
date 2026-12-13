<script lang="ts" setup>
import { AskCard } from "@cela/design";
import type { PressStamp } from "~~/shared/utils/press/index.ts";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "ask" ? press.card : undefined));
const { face, record, send, whenOf } = usePressCard(press);
const outcome = computed(() => record.value.card);
</script>

<template>
  <AskCard
    v-if="card"
    :action="card.action"
    :agent="face"
    :danger="card.isDanger"
    :error="outcome?.line"
    :reason="card.reason"
    :risk="card.risk"
    :sent="outcome?.line"
    :state="PressWorlds.stateOf(outcome)"
    :title="card.title"
    :when="whenOf(outcome)"
    @action="send({ act: 'go' })"
    @dismiss="send({ act: 'no' })"
  />
  <slot v-else />
</template>

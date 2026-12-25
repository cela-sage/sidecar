<script lang="ts" setup>
import { AskCard } from "@cela/design";
import type { PressStamp } from "~~/shared/utils/press/index.ts";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "ask" ? press.card : undefined));
const { earlier, face, kickerOf, outcome, pressed, send, shownOf, whenOf } = usePressCard(() => press);
</script>

<template>
  <AskCard
    v-if="card"
    :action="card.action"
    :agent="face"
    class="press"
    :danger="card.isDanger"
    :earlier="earlier"
    :error="PressWorlds.failedOf(outcome, 'Not sent.')"
    :kicker="kickerOf('asks')"
    :pressed="pressed"
    :reason="card.reason"
    :risk="card.risk"
    :sent="outcome?.line"
    :state="shownOf(outcome)"
    :title="card.title"
    :when="whenOf(outcome)"
    @action="send({ act: 'go' })"
    @dismiss="send({ act: 'no' })"
  />
  <slot v-else />
</template>

<style scoped>
.press {
  @apply mx-0 mt-0 mb-[1lh];
}
</style>

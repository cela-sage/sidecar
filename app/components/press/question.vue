<script lang="ts" setup>
import { AskCard, QuestionCard } from "@cela/design";
import type { PressStamp } from "~~/shared/utils/press/index.ts";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "question" ? press.card : undefined));
const { earlier, face, isReplaced, name, pickedOf, record, seat, send, shownOf, whenOf, world } = usePressCard(
  () => press,
);
const outcome = computed(() => record.value.card);
const options = computed(() => card.value?.options.map((label) => ({ label })) ?? []);
const shown = computed((): "asked" | "pressing" | "replaced" => {
  const now = shownOf(outcome.value);
  return now === "pressing" || now === "replaced" ? now : "asked";
});

const pick = (choice: "other" | number): void => {
  const label = typeof choice === "number" ? card.value?.options[choice] : undefined;
  if (label) void send({ act: "go", pick: label });
};
</script>

<template>
  <template v-if="card">
    <AskCard
      v-if="shownOf(outcome) === 'sent'"
      action=""
      class="press"
      :sent="outcome?.line"
      state="sent"
      :title="card.question"
      :when="whenOf(outcome)"
    />
    <div v-else class="press question">
      <QuestionCard
        :agent="face"
        :earlier="earlier"
        :kicker="PressWorlds.kickerOf({ world, seat, said: `${name} asks` })"
        other=""
        :options="options"
        :question="card.question"
        :error="PressWorlds.failedOf(outcome)"
        :pressed="pickedOf(card.options)"
        :state="shown"
        :when="isReplaced ? whenOf(outcome) : undefined"
        @pick="pick"
      />
    </div>
  </template>
  <slot v-else />
</template>

<style scoped>
.press {
  @apply mx-0 mt-0 mb-[1lh];
}

.question {
  @apply flex flex-col gap-1.5;
}
</style>

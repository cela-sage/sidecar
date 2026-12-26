<script lang="ts" setup>
import { Button, ErrorLine, Icon } from "@cela/design";
import type { PressStamp } from "~~/shared/utils/press/index.ts";
import type { PressShown } from "~/composables/press";

defineOptions({ inheritAttrs: false });

const FEW = 2;

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "question" ? press.card : undefined));
const { kickerOf, lookOf, outcome, pressing, send } = usePressCard(() => press);

const look = computed(() => lookOf(outcome.value));
const picked = computed(() => pressing.value?.pick);
const answered = computed(() => {
  const { error, sent, state } = look.value;
  const lines: Partial<Record<PressShown, string>> = { replaced: "Asked again below", returned: error, sent };
  return lines[state];
});

const pick = (option: string): void => {
  if (!picked.value) void send({ act: "go", pick: option });
};
</script>

<template>
  <div v-if="card" :aria-label="kickerOf('asks')" class="question" data-region="press-card" role="group">
    <div v-if="card.question">{{ card.question }}</div>
    <div v-if="answered" class="ink-ask__done" :class="{ 'ink-ask__returned': look.state === 'returned' }">
      <Icon v-if="look.state !== 'replaced'" :name="look.state === 'sent' ? 'check' : 'x'" :size="14" />
      <span class="ink-ask__said">{{ answered }}</span>
      <span v-if="look.when" class="ink-ask__when">{{ look.when }}</span>
    </div>
    <template v-else>
      <PressChoice
        v-if="card.options.length > FEW"
        :label="card.question ?? 'Your answer'"
        :options="card.options"
        :picked="picked"
        @pick="pick"
      />
      <div v-else class="answers">
        <Button
          v-for="option in card.options"
          :key="option"
          :aria-busy="picked === option"
          :aria-disabled="picked === option"
          class="answer"
          :disabled="!!picked && picked !== option"
          @click="pick(option)"
        >
          {{ option }}
        </Button>
      </div>
      <ErrorLine v-if="look.error" :text="look.error" />
    </template>
  </div>
  <slot v-else />
</template>

<style scoped>
.question {
  @apply mb-(--prose-gap) flex flex-col gap-(--prose-gap);
}

.answers {
  @apply flex flex-wrap gap-2;
}

/* An answer is a few words, and one that runs longer than the message is wide breaks its line. */
.answer {
  @apply h-auto min-h-8 max-w-full py-1.5 text-left whitespace-normal;
}
</style>

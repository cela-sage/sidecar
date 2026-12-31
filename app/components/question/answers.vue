<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { PressedAnswer } from "~/utils/question/answer";

const {
  by,
  isAnswering = false,
  size = "lg",
  isMulti = false,
  options,
  question,
  write,
} = defineProps<{
  by?: string;
  isAnswering?: boolean;
  size?: "lg" | "md" | "sm";
  isMulti?: boolean;
  options: PressedAnswer[];
  question: string;
  write?: string;
}>();
const emit = defineEmits<{ pick: [answer: string, from?: Element]; write: [] }>();

const pressed = ref<string>();
const isLighting = ref(false);
const root = useTemplateRef<HTMLElement>("root");
const shown = useStill(
  () => options,
  () => root.value ?? undefined,
);
const isList = computed(() => QuestionAnswer.isList(shown.value, isMulti));
const listed = computed(() => ({
  closed: true as const,
  options: shown.value,
  question,
  ...(isMulti ? { multi: true as const } : {}),
}));

const isHeld = computed(() => isAnswering || isLighting.value);

const variantOf = ({ label, tone }: PressedAnswer, at: number): PressedAnswer["tone"] => {
  if (pressed.value) return pressed.value === label ? "primary" : "secondary";
  return tone ?? (at ? "secondary" : "primary");
};

const pick = async (label: string, from?: Element): Promise<void> => {
  if (isMulti || !from) return emit("pick", label, from);
  pressed.value = label;
  isLighting.value = true;
  await nextTick();
  await Motion.settled(from);
  isLighting.value = false;
  emit("pick", label, from);
};

const press = (label: string, { currentTarget }: MouseEvent): Promise<void> =>
  pick(label, currentTarget instanceof Element ? currentTarget : undefined);

watch(
  () => isAnswering,
  (is) => {
    if (!is) pressed.value = undefined;
  },
);
</script>

<template>
  <div ref="root" class="answers" :data-list="isList" :data-size="size">
    <slot />
    <QuestionOptions
      v-if="isList"
      :by="by"
      :is-answering="isHeld"
      is-bare
      :picked="pressed"
      :question="listed"
      @pick="pick"
    />
    <div v-if="write || (!isList && shown.length)" :aria-label="question" class="buttons" role="group">
      <template v-if="!isList">
        <Tooltip
          v-for="(one, at) in shown"
          :key="one.label"
          :label="one.reason ?? ''"
          :open="one.reason ? undefined : false"
        >
          <Button
            :data-pressed="pressed === one.label"
            :disabled="isHeld"
            :size="size"
            :variant="variantOf(one, at)"
            @click="press(one.label, $event)"
          >
            {{ one.label }}
          </Button>
        </Tooltip>
      </template>
      <slot name="buttons" />
      <Button v-if="write" :size="size" variant="secondary" @click="emit('write')">{{ write }}</Button>
    </div>
  </div>
</template>

<style scoped>
.answers {
  @apply mt-3 flex flex-col gap-3;
}

.answers[data-size="sm"] {
  @apply mt-0;
}

.buttons {
  @apply flex flex-wrap gap-2;
}

.buttons :deep(:is(.ink-btn--secondary, .ink-btn--danger):enabled) {
  @apply bg-ink/12 hover:bg-ink/20;
}

.buttons :deep(.ink-btn[data-pressed="true"]:disabled) {
  @apply bg-invert text-on-invert;
}
</style>

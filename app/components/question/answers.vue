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

const names = $names();
const pressed = ref<string>();
const isLighting = ref(false);
const root = useTemplateRef<HTMLElement>("root");
const shown = useStill(
  () => options,
  () => root.value ?? undefined,
);
const shape = computed(() => QuestionAnswer.shapeOf(shown.value, isMulti));
const listed = computed(() => ({
  closed: true as const,
  options: shown.value,
  question,
  ...(isMulti ? { multi: true as const } : {}),
}));

const isHeld = computed(() => isAnswering || isLighting.value);
const lit = computed(() => pressed.value ?? (by && !isHeld.value ? shown.value[0]?.label : undefined));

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
  emit("pick", label, from.querySelector("[data-main='true']") ?? from);
};

// The second click of a double one would answer what the first one just brought under the pointer.
const press = async (label: string, { currentTarget, detail }: MouseEvent): Promise<void> => {
  if (detail < 2) await pick(label, currentTarget instanceof Element ? currentTarget : undefined);
};

watch(
  () => isAnswering,
  (is) => {
    if (!is) pressed.value = undefined;
  },
);
</script>

<template>
  <div ref="root" class="answers" :data-foot="!!$slots.foot" :data-list="shape !== 'buttons'" :data-size="size">
    <slot />
    <div v-if="shape === 'tiles'" :aria-label="question" class="tiles" role="group">
      <div class="grid" :data-count="shown.length">
        <QuestionTile
          v-for="(one, at) in shown"
          :key="one.label"
          :description="one.description"
          :disabled="isHeld"
          :is-main="lit === one.label"
          :label="one.label"
          :mark="by && !at ? `${by}'s pick` : undefined"
          :svg="one.svg ?? ''"
          @click="press(one.label, $event)"
        />
      </div>
    </div>
    <QuestionOptions
      v-else-if="shape === 'rows'"
      :by="by"
      :is-answering="isHeld"
      is-bare
      :picked="pressed"
      :question="listed"
      @pick="pick"
    />
    <div v-if="write || (shape === 'buttons' && shown.length)" :aria-label="question" class="buttons" role="group">
      <template v-if="shape === 'buttons'">
        <Tooltip
          v-for="(one, at) in shown"
          :key="one.label"
          :label="names.named(one.reason ?? '')"
          :open="one.reason ? undefined : false"
        >
          <Button
            :data-pressed="pressed === one.label"
            :disabled="isHeld"
            :size="size"
            :variant="variantOf(one, at)"
            @click="press(one.label, $event)"
          >
            {{ names.named(one.label) }}
          </Button>
        </Tooltip>
      </template>
      <slot name="buttons" />
      <Button v-if="write" :size="size" variant="secondary" @click="emit('write')">{{ write }}</Button>
    </div>
    <slot name="foot" />
  </div>
</template>

<style scoped>
.answers {
  @apply mt-3 flex flex-col gap-3;
}

.answers[data-size="sm"] {
  @apply mt-0;
}

.tiles {
  @apply @container;
}

.grid {
  @apply -mb-3 grid grid-cols-2 gap-x-2;
}

.grid:is([data-count="3"], [data-count="5"]) {
  @apply @xs:grid-cols-3;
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

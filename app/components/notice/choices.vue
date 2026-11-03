<script lang="ts" setup>
import type { Choice } from "~/utils/notice-cards";

const {
  choices,
  hint,
  isAnswering = false,
  isError = false,
  isMulti = false,
  isSleeping = false,
  label,
  picked,
  status,
} = defineProps<{
  choices: Choice[];
  hint?: string;
  isAnswering?: boolean;
  isError?: boolean;
  isMulti?: boolean;
  isSleeping?: boolean;
  label: string;
  picked?: string;
  status?: string;
}>();
const emit = defineEmits<{ pick: [label: string]; send: [text: string] }>();

const chosen = ref<string[]>([]);
const words = ref("");
const typed = computed(() => words.value.trim());
const columns = computed(() => (choices.length === 1 ? 1 : choices.length === 3 ? 3 : 2));
const isOff = computed(() => isSleeping || isAnswering);

const isOn = (one: Choice): boolean => (isMulti ? chosen.value.includes(one.label) : picked === one.label);

const press = (one: Choice): void => {
  if (isOff.value || one.isAsleep) return;
  if (!isMulti) return emit("pick", one.label);
  chosen.value = isOn(one) ? chosen.value.filter((other) => other !== one.label) : [...chosen.value, one.label];
};

const send = (): void => {
  if (isOff.value) return;
  const labels = choices.map((one) => one.label).filter((one) => chosen.value.includes(one));
  const text = [...labels, ...(typed.value ? [typed.value] : [])].join(", ");
  if (text) emit("send", text);
};
</script>

<template>
  <div class="foot">
    <span v-if="status" class="status" :data-error="isError" role="status">{{ status }}</span>
    <div v-if="choices.length" class="choices" role="group" :aria-label="label" :style="{ '--columns': columns }">
      <UiButton
        v-for="one in choices"
        :key="one.label"
        class="choice"
        :aria-pressed="isOn(one)"
        :data-tip="one.tip"
        :disabled="isOff || one.isAsleep"
        size="sm"
        :variant="one.isInk ? 'primary' : 'outline'"
        @click="press(one)"
      >
        {{ one.label }}
      </UiButton>
    </div>
    <div v-if="hint" class="other" :data-typing="!!typed">
      <UiTextInput
        v-model="words"
        :aria-label="`${hint}: ${label}`"
        :disabled="isOff"
        :placeholder="hint"
        variant="bare"
        @keydown.enter.prevent="send"
      />
      <UiButton v-if="typed || isMulti" :disabled="isOff || (!typed && !chosen.length)" size="xs" @click="send">
        Send
      </UiButton>
    </div>
  </div>
</template>

<style scoped>
.foot {
  @apply flex flex-none flex-col gap-1.5;
}

.status {
  @apply typo-caption text-muted;
}

.status[data-error="true"] {
  @apply text-error;
}

.choices {
  @apply grid gap-1.5;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
}

.choice {
  @apply min-w-0 truncate;
}

.choice[aria-pressed="true"] {
  @apply border-primary bg-primary-soft;
}

.other {
  @apply flex h-7.5 items-center gap-1.5 rounded-field border border-border-strong bg-raised pr-0.75 pl-2.5;
}

.other[data-typing="true"] {
  @apply border-primary;
}

.other > :first-child {
  @apply min-w-0 flex-1;
}
</style>

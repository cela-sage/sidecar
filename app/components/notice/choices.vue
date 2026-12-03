<script lang="ts" setup>
import { FingerprintPattern } from "@lucide/vue";
import { useResizeObserver } from "@vueuse/core";
import type { Choice } from "~/utils/notice-cards";

const {
  choices,
  hint,
  isAnswering = false,
  isError = false,
  isMulti = false,
  isSleeping = false,
  isWarning = false,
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
  isWarning?: boolean;
  label: string;
  picked?: string;
  status?: string;
}>();
const emit = defineEmits<{ pick: [label: string]; send: [text: string] }>();

const { attach, clear, files, isPending, remove } = useAttached();
const group = useTemplateRef<HTMLElement>("group");
const chosen = ref<string[]>([]);
const words = ref("");
const clipped = ref<string[]>([]);
const typed = computed(() => words.value.trim());
const columns = computed(() => ([1, 3].includes(choices.length) ? choices.length : 2));
const isOff = computed(() => isSleeping || isAnswering);

const measure = (): void => {
  clipped.value = [...(group.value?.querySelectorAll<HTMLElement>(".label") ?? [])]
    .filter((one) => one.scrollWidth > one.clientWidth + 1)
    .map((one) => one.dataset.label ?? "");
};

const tipOf = (one: Choice): string | undefined =>
  clipped.value.includes(one.label) ? [one.label, one.tip].filter(Boolean).join(" · ") : one.tip;

const paste = (event: ClipboardEvent): void => {
  const taken = Attachments.taken(event);
  if (taken.length) attach(taken);
};

useResizeObserver(group, measure);
watch(
  () => choices,
  () => void nextTick(measure),
  { deep: true },
);
onMounted(measure);

const isOn = (one: Choice): boolean => (isMulti ? chosen.value.includes(one.label) : picked === one.label);

const press = (one: Choice): void => {
  if (isOff.value || one.isAsleep) return;
  if (!isMulti) return emit("pick", one.label);
  chosen.value = isOn(one) ? chosen.value.filter((other) => other !== one.label) : [...chosen.value, one.label];
};

const send = (): void => {
  if (isOff.value || isPending.value) return;
  const labels = choices.map((one) => one.label).filter((one) => chosen.value.includes(one));
  const said = [...labels, ...(typed.value ? [typed.value] : [])].join(", ");
  if (!said && !files.value.length) return;
  emit(
    "send",
    AttachedFiles.append(
      said,
      files.value.map((one) => one.path),
    ),
  );
  clear();
};
</script>

<template>
  <div class="foot">
    <span v-if="status" class="status" :data-error="isError" :data-warning="isWarning" role="status">{{ status }}</span>
    <div
      v-if="choices.length"
      ref="group"
      class="choices"
      role="group"
      :aria-label="label"
      :style="{ '--columns': columns }"
    >
      <UiButton
        v-for="one in choices"
        :key="one.label"
        class="choice"
        :aria-pressed="isOn(one)"
        :data-tip="tipOf(one)"
        :disabled="isOff || one.isAsleep"
        size="sm"
        :variant="one.isInk ? 'primary' : 'outline'"
        @click="press(one)"
      >
        <UiIcon v-if="one.isTouch" :icon="FingerprintPattern" size="xs" />
        <span class="label" :data-clipped="clipped.includes(one.label)" :data-label="one.label">{{ one.label }}</span>
      </UiButton>
    </div>
    <div v-if="hint" class="other" :data-typing="!!typed || !!files.length">
      <NoticeChips v-if="files.length" :files="files" @remove="remove" />
      <UiTextInput
        v-model="words"
        :aria-label="`${hint}: ${label}`"
        :disabled="isOff"
        :placeholder="hint"
        variant="bare"
        @keydown.enter.prevent="send"
        @paste="paste"
      />
      <UiButton
        v-if="typed || isMulti || files.length"
        :disabled="isOff || isPending || (!typed && !chosen.length && !files.length)"
        size="xs"
        @click="send"
      >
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
  @apply ink-text-caption text-ink-secondary;
}

.status[data-error="true"] {
  @apply text-danger;
}

.status[data-warning="true"] {
  @apply text-ink;
}

.choices {
  @apply grid gap-1.5;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
}

.choice {
  @apply min-w-0;
}

.label {
  @apply block max-w-full overflow-hidden whitespace-nowrap;
}

.label[data-clipped="true"] {
  mask-image: linear-gradient(to right, black calc(100% - 24px), transparent);
}

.choice[aria-pressed="true"] {
  @apply border-line-strong bg-surface-raised;
}

.other {
  @apply flex h-7.5 items-center gap-1.5 rounded-lg border border-line-strong bg-surface pr-0.75 pl-2.5;
}

.other[data-typing="true"] {
  @apply border-line-strong;
}

.other > :first-child {
  @apply min-w-0 flex-1;
}

.other > .chips {
  @apply flex-none;
}

.other > .chips + * {
  @apply min-w-0 flex-1;
}
</style>

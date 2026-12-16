<script lang="ts" setup>
import { Button, ErrorLine, Icon } from "@cela/design";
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

const { attach, clear, failure, files, isPending, remove } = useAttached();
const LETTERS = "ABCDEFGHIJ";

const chosen = ref<string[]>([]);
const words = ref("");
const typed = computed(() => words.value.trim());
const isOff = computed(() => isSleeping || isAnswering);
const isAction = computed(() => choices.length === 1 && !hint);

const paste = (event: ClipboardEvent): void => {
  const taken = Attachments.taken(event);
  if (taken.length) attach(taken);
};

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
    <div v-if="isAction && choices[0]" class="action">
      <Button
        :disabled="isOff || choices[0].isAsleep"
        :variant="choices[0].isInk ? 'primary' : 'secondary'"
        @click="press(choices[0])"
      >
        {{ choices[0].label }}
      </Button>
      <span v-if="choices[0].tip" class="tip">{{ choices[0].tip }}</span>
    </div>
    <div v-else-if="choices.length || hint" class="choices" role="group" :aria-label="label">
      <button
        v-for="(one, at) in choices"
        :key="one.label"
        class="ink-question__option"
        :aria-pressed="isOn(one)"
        :disabled="isOff || one.isAsleep"
        type="button"
        @click="press(one)"
      >
        <kbd class="ink-question__letter">{{ LETTERS.charAt(at) }}</kbd>
        <span class="ink-question__text">
          <span>{{ one.label }}</span>
          <span v-if="one.tip || one.isTouch" class="ink-question__reason">
            <Icon v-if="one.isTouch" class="touch" name="fingerprint" :size="12" />{{ one.tip }}
          </span>
        </span>
      </button>
      <label v-if="hint" class="ink-question__option other" :data-typing="!!typed || !!files.length">
        <kbd class="ink-question__letter">{{ LETTERS.charAt(choices.length) }}</kbd>
        <span class="other-body">
          <NoticeChips v-if="files.length" :files="files" @remove="remove" />
          <input
            v-model="words"
            class="other-input"
            :aria-label="`${hint}: ${label}`"
            :disabled="isOff"
            :placeholder="hint"
            @keydown.enter.prevent="send"
            @paste="paste"
          />
        </span>
        <Button
          v-if="typed || isMulti || files.length"
          :disabled="isOff || isPending || (!typed && !chosen.length && !files.length)"
          kbd="↵"
          size="sm"
          variant="primary"
          @click="send"
        >
          Send
        </Button>
      </label>
    </div>
    <ErrorLine v-if="failure" class="failed" :text="failure" />
  </div>
</template>

<style scoped>
.failed {
  @apply mt-2;
}

.foot {
  @apply flex flex-col gap-1;
}

.status {
  @apply px-2 ink-text-caption text-ink-secondary;
}

.status[data-error="true"] {
  @apply text-danger;
}

.status[data-warning="true"] {
  @apply text-ink;
}

.action {
  @apply flex items-center gap-3 px-2 pt-1;
}

.tip {
  @apply min-w-0 flex-1 ink-text-caption text-ink-tertiary;
}

.choices {
  @apply flex flex-col;
}

.ink-question__option[aria-pressed="true"] {
  @apply bg-line;
}

.ink-question__option:disabled {
  @apply cursor-default opacity-60;
}

.touch {
  @apply mr-1 inline align-[-2px];
}

.other {
  @apply items-center;
}

.other-body {
  @apply flex min-w-0 flex-1 flex-col gap-1.5;
}

.other-input {
  @apply w-full min-w-0 border-0 bg-transparent p-0 ink-text-body text-ink outline-none placeholder:text-ink-tertiary;
}
</style>

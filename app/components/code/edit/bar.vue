<script lang="ts" setup>
import { Button, Composer, IconButton } from "@cela/design";
import type { CodeEdit } from "~/types/code";

const { edit } = defineProps<{ edit: CodeEdit }>();
const emit = defineEmits<{ close: []; keep: []; write: [words: string] }>();

const { chat, edit: edits } = $code();
const bar = useTemplateRef<HTMLElement>("bar");
const words = computed({ get: () => edit.words, set: (next) => edits.type(next) });

const step = computed(() => CodeEdits.stepOf(edit));
const name = computed(() => edit.at.hearer?.face.name ?? "");
const placeholder = computed(() => {
  if (step.value === "writing") return edit.asked;
  if (step.value === "written") return "Change something else";
  return edit.at.canWrite ? "Say what to change" : `Tell ${name.value} what to change`;
});
const failure = computed(() =>
  edit.isLost ? "These lines changed in the meantime, so select them again." : edit.failure,
);

const send = (text: string): void => {
  if (edit.at.canWrite) emit("write", text.trim());
  else void edits.send(text);
};

const back = (): void => {
  if (edit.isLost) emit("close");
  else if (step.value === "writing") edits.stop();
  else if (step.value === "written") edits.undo();
  else emit("close");
};

const isWritten = computed(() => step.value === "written" && !edit.isLost);

// Stopped here, so ⌘↵ and Esc never reach the editor under it or the app.
const onKey = (event: KeyboardEvent): void => {
  event.stopPropagation();
  const isMod = event.metaKey || event.ctrlKey;
  const act = {
    Backspace: isMod && isWritten.value && !edit.words ? back : undefined,
    Enter: isMod && isWritten.value ? () => emit("keep") : undefined,
    Escape: back,
  }[event.key];
  if (!act) return;
  event.preventDefault();
  act();
};

const focus = (): void => bar.value?.querySelector("textarea")?.focus({ preventScroll: true });

const unseen = computed(() => {
  const { key } = edit.at.hearer ?? {};
  return key && edit.telling === "there" && !chat.isBeside(key) ? key : undefined;
});

defineExpose({ focus });
onMounted(() => setTimeout(focus, 0));
watch(step, focus, { flush: "post" });
</script>

<template>
  <div ref="bar" class="bar" data-region="code-edit" :data-step="step" @keydown="onKey">
    <div v-if="step === 'sent' && edit.at.hearer" class="sent" role="status">
      <CodeFace :agent="edit.at.hearer" :size="24" />
      <span class="who" :data-telling="edit.telling">
        {{ edit.telling === "going" ? `Telling ${name}` : `${name} has it` }}
      </span>
      <Button v-if="unseen" size="sm" variant="ghost" @click="chat.showAt({ key: unseen })">Open chat</Button>
      <IconButton icon="x" label="Close" size="sm" @click="emit('close')" />
    </div>
    <Composer
      v-else
      v-model="words"
      :busy="step === 'writing'"
      :error="failure"
      float
      label="What to change"
      :placeholder="placeholder"
      :send-tip="edit.at.canWrite ? 'Change it' : `Send to ${name}`"
      @send="send"
      @stop="edits.stop"
    >
      <template v-if="!edit.at.canWrite && edit.at.hearer" #start>
        <CodeFace :agent="edit.at.hearer" :size="24" />
      </template>
      <template #end>
        <div class="acts">
          <template v-if="isWritten">
            <Button kbd="⌘⌫" size="sm" variant="ghost" @click="edits.undo">Undo</Button>
            <Button kbd="⌘↵" size="sm" variant="primary" @click="emit('keep')">Keep</Button>
          </template>
          <Button
            v-else-if="step === 'asking' && edit.at.canWrite && edit.at.hearer"
            :disabled="!edit.words.trim()"
            size="sm"
            variant="ghost"
            @click="edits.send(edit.words)"
          >
            <CodeFace :agent="edit.at.hearer" />
            Send to {{ name }}
          </Button>
        </div>
      </template>
    </Composer>
    <p v-if="edit.said.length" class="said">{{ edit.said.join(" ") }}</p>
  </div>
</template>

<style scoped>
.bar {
  @apply flex w-full max-w-180 flex-col gap-2 font-sans text-ink select-text [--ink-fill:var(--surface)];
}

/* Monaco outlines every textarea inside it, and the whole field shows its focus already. */
.bar :deep(.ink-composer__input) {
  @apply outline-none!;
}

.sent {
  @apply flex h-12 items-center gap-2 rounded-full bg-surface px-3;
}

.who {
  @apply min-w-0 flex-1 truncate ink-text-small;
}

.who[data-telling="going"] {
  @apply ink-breathe text-ink-secondary;
}

.acts {
  @apply flex h-8 flex-none items-center gap-1;
}

.said {
  @apply m-0 px-4 ink-text-small text-pretty text-ink-secondary;
}

.bar[data-step="writing"] :deep(.ink-composer__input::placeholder) {
  @apply ink-breathe;
}
</style>

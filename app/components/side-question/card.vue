<script lang="ts" setup>
import { Button, ErrorLine, Icon, Tooltip } from "@cela/design";
import { revealLines } from "~/components/markdown/line.vue";
import type { SideThread } from "~/utils/side-question";
import type { LineSpan } from "~/utils/editor/code/notes";

const { reveal, source, thread } = defineProps<{
  reveal?: (lines: LineSpan) => void;
  source: "code" | "prose";
  thread: SideThread;
}>();

const sides = $sideQuestion();
const { sessionState } = useScreen();
const scroller = useTemplateRef<HTMLElement>("scroller");
const field = useTemplateRef<HTMLElement>("field");
const undoButton = useTemplateRef<{ $el: HTMLElement }>("undoButton");

provide(revealLines, (lines) => reveal?.(lines));

const state = computed(() => SideQuestion.stateOf(thread));
const isBusy = computed(() => state.value === "asking" || state.value === "followup");
const isSending = ref(false);
const answered = computed(() => thread.turns.filter((turn) => !!turn.answer).length);
const canSend = computed(
  () => !isBusy.value && !isSending.value && answered.value > 0 && sessionState.value !== "gone",
);
const file = computed(() => (source === "code" ? basename(thread.anchor.place) : undefined));
const draft = computed({
  get: () => thread.draft,
  set: (text: string) => sides.setDraft(thread.id, text),
});
const went = computed(() => {
  const count = answered.value;
  const few: Partial<Record<number, string>> = {
    1: "Your question and its answer",
    2: "Your two questions and both answers",
  };
  const asked = few[count] ?? `Your ${count} questions and their answers`;
  return `${asked} went with it${thread.draft.trim() ? ", and so did what you typed" : ""}.`;
});

const focusField = (): void => {
  field.value?.querySelector("textarea")?.focus({ preventScroll: true });
};

const ask = (): void => {
  const question = draft.value.trim();
  if (!question || isBusy.value) return;
  sides.follow(thread.id, question);
};

const resolve = async (): Promise<void> => {
  sides.resolve(thread.id);
  await nextTick();
  undoButton.value?.$el.focus({ preventScroll: true });
};

const undo = async (): Promise<void> => {
  sides.undo(thread.id);
  await nextTick();
  focusField();
};

const sendFailure = ref<string>();

// A send that failed says so at the card's foot, and the line goes once the next send starts.
const send = async (): Promise<void> => {
  if (!canSend.value) return;
  isSending.value = true;
  sendFailure.value = undefined;
  try {
    const reply = await sides.send(thread.id);
    if (reply === "unreachable")
      sendFailure.value = "Sidecar could not reach its server. Send it again once Sidecar is back.";
    else if (reply && !reply.delivered)
      sendFailure.value = "The conversation did not take it. Send it again in a moment.";
  } finally {
    isSending.value = false;
  }
};

// Stopped here, every key stays the card's: Monaco's ⌘⇧K, the tray's ⌘↵ and the app's Esc all sit above it.
const onKey = (event: KeyboardEvent): void => {
  event.stopPropagation();
  const mod = event.metaKey || event.ctrlKey;
  if (event.key === "Escape") {
    event.preventDefault();
    if (isBusy.value) sides.stop(thread.id);
    else if (event.target instanceof HTMLElement) event.target.blur();
  } else if (event.key === "Enter" && mod) {
    event.preventDefault();
    void send();
  } else if (event.key === "Backspace" && mod && !draft.value && !isBusy.value) {
    event.preventDefault();
    void resolve();
  }
};

const onFieldKey = (event: KeyboardEvent): void => {
  if (event.key !== "Enter" || event.shiftKey || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  ask();
};

const onFoldedKey = (event: KeyboardEvent): void => {
  event.stopPropagation();
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
    event.preventDefault();
    void undo();
  }
};

watch(
  () => [thread.turns.length, thread.turns.at(-1)?.answer, thread.turns.at(-1)?.failure],
  async () => {
    await nextTick();
    if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight;
  },
  { immediate: true },
);

// After the popover hands focus back to whatever opened it, or Esc never reaches Stop.
onMounted(() => {
  if (sides.claimFocus(thread.id)) setTimeout(focusField, 0);
});
</script>

<template>
  <div
    v-if="state === 'resolved'"
    class="folded"
    data-region="side-question"
    data-state="resolved"
    role="status"
    @keydown="onFoldedKey"
  >
    <Icon class="tick" name="check" :size="12" />
    <span class="folded-title">Resolved</span>
    <span class="folded-question">{{ thread.turns[0]?.question ?? thread.draft }}</span>
    <Tooltip kbd="⌘Z" label="Undo">
      <Button ref="undoButton" size="sm" variant="ghost" @click="undo">Undo</Button>
    </Tooltip>
  </div>

  <div v-else class="card" data-region="side-question" :data-source="source" :data-state="state" @keydown="onKey">
    <header class="head">
      <span class="target mono-meta">{{ thread.anchor.label }}</span>
      <Tooltip v-if="state !== 'sent'" label="A side question. The session isn't told until you send it.">
        <span class="only mono-meta" tabindex="0">only you</span>
      </Tooltip>
    </header>

    <blockquote v-if="source === 'prose' && thread.anchor.quote" class="quote">{{ thread.anchor.quote }}</blockquote>

    <div v-if="state === 'sent'" class="sent" role="status">
      <span class="sent-title">
        <Icon name="check" :size="12" />
        Sent to the conversation
      </span>
      <span class="sent-line">Claude acts on it next. {{ went }}</span>
    </div>

    <template v-else>
      <div v-if="thread.turns.length" ref="scroller" class="thread" data-region="side-question-thread" @wheel.stop>
        <template v-for="turn in thread.turns" :key="turn.id">
          <div class="asked">
            <span class="mono-meta">You asked</span>
            <span class="asked-text">{{ turn.question }}</span>
          </div>
          <MarkdownMessage v-if="turn.answer" class="answer" :line-refs-of="file" :value="turn.answer" />
          <p v-else-if="turn.failure" class="failure">{{ turn.failure }}</p>
          <template v-else>
            <p class="thinking">Reading the file…</p>
            <span v-if="thread.turns.length === 1" class="bones" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </template>
        </template>
      </div>

      <div ref="field" class="field" :data-busy="isBusy">
        <textarea
          v-model="draft"
          aria-label="Ask a follow-up"
          class="ask"
          :placeholder="isBusy ? 'Claude is answering' : thread.turns.length ? 'Ask a follow-up' : 'Ask about this'"
          rows="1"
          @keydown="onFieldKey"
        />
      </div>

      <ErrorLine v-if="sendFailure" class="send-failed" :text="sendFailure" />
      <footer class="actions">
        <Tooltip v-if="isBusy" kbd="esc" label="Stop">
          <Button size="sm" variant="ghost" @click="sides.stop(thread.id)">Stop</Button>
        </Tooltip>
        <template v-else>
          <Button v-if="state === 'failed'" size="sm" variant="ghost" @click="sides.retry(thread.id)">Ask again</Button>
          <Tooltip kbd="⌘⌫" label="Done with it">
            <Button size="sm" variant="ghost" @click="resolve">Resolve</Button>
          </Tooltip>
          <Tooltip
            v-if="answered"
            :kbd="sessionState === 'gone' ? undefined : '⌘↵'"
            :label="
              sessionState === 'gone'
                ? 'The session is gone, so nothing can be sent to it'
                : 'Send the thread to the session so Claude acts on it'
            "
          >
            <Button :aria-disabled="!canSend" size="sm" variant="ghost" @click="send">Send to conversation</Button>
          </Tooltip>
        </template>
      </footer>
    </template>
  </div>
</template>

<style scoped>
.send-failed {
  @apply px-3 pt-2;
}

.card {
  @apply flex w-full flex-col gap-2.5 rounded-lg border border-line bg-surface-raised px-3.5 py-3 font-sans text-ink select-text [--ink-fill:var(--surface)];
}

.head {
  @apply flex min-w-0 items-center gap-2;
}

.target {
  @apply min-w-0 flex-1 truncate text-ink-tertiary;
}

.only {
  @apply flex-none text-ink-tertiary;
}

.quote {
  @apply quote line-clamp-3;
}

.sent {
  @apply flex flex-col items-start gap-0.75 rounded-md bg-surface px-3 py-2;
}

.sent-title {
  @apply flex items-center gap-1.5 ink-text-small font-medium text-success;
}

.sent-line {
  @apply ink-text-caption leading-normal text-pretty text-ink-secondary;
}

.thread {
  @apply flex h-43 scrollbar-thin flex-col gap-2 overflow-y-auto overscroll-contain;
}

.asked {
  @apply flex flex-none flex-col gap-0.5;
}

.asked .mono-meta {
  @apply text-ink-secondary;
}

.asked-text {
  @apply ink-text-small whitespace-pre-wrap text-ink-secondary;
}

.answer {
  @apply flex-none ink-text-small text-pretty;
}

.failure {
  @apply m-0 flex-none ink-text-small text-ink-secondary;
}

.ask {
  @apply m-0 box-border max-h-26 min-h-8 w-full resize-none rounded-lg border-0 bg-surface px-3 py-1.5 ink-text-small text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring;
  field-sizing: content;
}

.thinking {
  @apply m-0 flex-none ink-text-small;
}

.bones {
  @apply flex flex-none flex-col gap-2.25 pt-0.5;
}

.bones span {
  @apply h-2 rounded-full bg-ink/7;
}

.bones span:nth-child(2) {
  @apply w-11/12;
}

.bones span:nth-child(3) {
  @apply w-7/12;
}

.field[data-busy="true"] {
  @apply opacity-50;
}

.actions {
  @apply -mt-1 mr-0 -mb-1.5 -ml-1.5 flex flex-wrap gap-1;
}

.folded {
  @apply flex h-11 w-full items-center gap-2 rounded-lg border border-line bg-surface py-0 pr-2 pl-3 font-sans text-ink;
}

.tick {
  @apply flex-none text-success;
}

.folded-title {
  @apply flex-none ink-text-small font-medium;
}

.folded-question {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}
</style>

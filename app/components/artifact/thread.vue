<script lang="ts" setup>
import { AgentAvatar, Button, IconButton, Quote, Tooltip } from "@cela/design";
import type { ReviewThread, ThreadReply } from "~~/shared/types/artifact";
import type { Pin } from "~/utils/comment";

const { adrift = false, pin, slug } = defineProps<{ adrift?: boolean; pin: Pin; slug: string }>();

const emit = defineEmits<{ close: [] }>();

const { draft } = $composer();
const at = ref(0);
const words = ref("");

const thread = computed<ReviewThread | undefined>(() => pin.threads[Math.min(at.value, pin.threads.length - 1)]);

const messages = computed<ThreadReply[]>(() => {
  const one = thread.value;
  if (!one) return [];
  return [{ at: one.at, body: one.body, by: one.by, id: one.id }, ...one.replies];
});

// Two intents on one thread need two ids, or hitting Resolve would swallow a reply already waiting.
const replyId = computed(() => `reply:${thread.value?.id ?? ""}`);
const resolveId = computed(() => `resolve:${thread.value?.id ?? ""}`);

const replyQueued = computed(() => draft.blocks.some((one) => one.id === replyId.value));
const resolveQueued = computed(() => draft.blocks.some((one) => one.id === resolveId.value));

const where = computed(() => {
  if (adrift) return `${plural(pin.threads.length, "note")} · the text they quote is gone from this version`;
  return pin.label || "Somewhere on the page";
});

const initialOf = (by: string): string => {
  return authorOf(by).charAt(0).toUpperCase();
};

const step = (by: number): void => {
  at.value = (at.value + by + pin.threads.length) % pin.threads.length;
  words.value = "";
};

const reply = (): void => {
  const text = words.value.trim();
  const one = thread.value;
  if (!text || !one) return;
  draft.attach({ id: replyId.value, label: `Reply to note ${one.n} of ${slug}`, text });
  words.value = "";
};

// Nothing here writes the artifact, so resolving asks Claude in a sentence rather than flipping state.
const resolve = (): void => {
  const one = thread.value;
  if (!one) return;
  draft.attach({ id: resolveId.value, label: `Resolve note ${one.n} of ${slug}`, text: `Resolve note ${one.n}.` });
};

const onKey = (event: KeyboardEvent): void => {
  if (event.key !== "Enter" || event.shiftKey) return;
  event.preventDefault();
  reply();
};
</script>

<template>
  <div v-if="thread" class="thread" data-region="read-thread">
    <p class="where ink-text-caption">{{ where }}</p>

    <header>
      <span class="title">Comment</span>
      <span class="meta ink-text-caption">
        Note {{ thread.n }} · {{ relativeAge(thread.at) }} · {{ thread.status }}
      </span>
      <span class="spacer" />
      <span v-if="pin.threads.length > 1" class="pager">
        <IconButton icon="chevronLeft" size="sm" label="Previous note" @click="step(-1)" />
        <span class="ink-text-caption">{{ at + 1 }}/{{ pin.threads.length }}</span>
        <IconButton icon="chevronRight" size="sm" label="Next note" @click="step(1)" />
      </span>
      <Button v-if="thread.status === 'open'" size="sm" @click="resolve">
        {{ resolveQueued ? "Resolve requested" : "Ask Claude to resolve" }}
      </Button>
    </header>

    <Quote v-if="thread.anchor?.quote">{{ thread.anchor.quote }}</Quote>
    <p v-if="pin.weak" class="warn ink-text-caption">This quote appears more than once — the pill sits on the first</p>

    <div v-for="message in messages" :key="message.id" class="message">
      <span v-if="authorOf(message.by) === 'you'" aria-hidden="true" class="ink-person who">
        {{ initialOf(message.by) }}
      </span>
      <AgentAvatar
        v-else
        :animated="false"
        class="who"
        :size="20"
        v-bind="faceOf({ name: authorOf(message.by), role: undefined })"
      />
      <div class="said">
        <MarkdownMessage class="body" :value="message.body" />
        <span class="meta ink-text-caption">{{ authorOf(message.by) }} · {{ relativeAge(message.at) }}</span>
      </div>
    </div>

    <p v-if="replyQueued || resolveQueued" class="queued ink-text-caption">In the prompt · waits for Send</p>

    <textarea
      v-model="words"
      aria-label="Reply to Claude"
      class="field"
      placeholder="Reply to Claude…"
      rows="2"
      @keydown="onKey"
    />

    <footer>
      <Tooltip kbd="esc" label="Close">
        <Button size="sm" variant="ghost" @click="emit('close')">Close</Button>
      </Tooltip>
      <Tooltip kbd="↵" label="Add to the prompt">
        <Button :disabled="!words.trim()" size="sm" @click="reply">Reply</Button>
      </Tooltip>
    </footer>
  </div>
</template>

<style scoped>
.field {
  @apply m-0 box-border max-h-40 min-h-13 w-full resize-none rounded-lg border-0 bg-[var(--ink-fill,var(--surface-raised))] px-3 py-2 ink-text-small text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring;
  field-sizing: content;
}

.thread {
  @apply flex flex-col gap-2.5 px-3.5 py-3;
}

.where {
  @apply m-0 text-ink-tertiary;
}

header {
  @apply flex flex-wrap items-center gap-x-2 gap-y-1.5;
}

.title {
  @apply ink-text-small-strong;
}

.meta {
  @apply text-ink-tertiary;
}

.spacer {
  @apply flex-1;
}

.pager {
  @apply inline-flex items-center gap-0.5 text-ink-secondary;
}

.warn {
  @apply m-0 text-ink;
}

.message {
  @apply flex gap-2.5;
}

.who {
  @apply mt-0.5 flex-none [--s:20px];
}

.said {
  @apply min-w-0;
}

.body {
  @apply m-0;
}

.queued {
  @apply m-0 text-ink;
}

footer {
  @apply flex items-center justify-end gap-1.5;
}
</style>

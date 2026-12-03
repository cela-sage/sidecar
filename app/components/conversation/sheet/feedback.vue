<script lang="ts" setup>
import { Button } from "@cela/design";
import type { FeedbackDone } from "~~/shared/types/feedback";

const { text = "" } = defineProps<{ text?: string }>();
const emit = defineEmits<{ close: [] }>();

const draft = ref(text);
const isSending = ref(false);
const sent = ref<string>();
const failure = ref<string>();

const send = async (): Promise<void> => {
  if (isSending.value || !draft.value.trim()) return;
  isSending.value = true;
  failure.value = undefined;
  const done = await $fetch<FeedbackDone>("/api/feedback", { body: { text: draft.value }, method: "POST" }).catch(
    (error: unknown): FeedbackDone => ({ deny: failReason(error) ?? "The sidecar did not answer" }),
  );
  isSending.value = false;
  sent.value = done.id;
  failure.value = done.deny;
};
</script>

<template>
  <ConversationSheetFrame is-short meta="goes to Anthropic" title="Feedback" @close="emit('close')">
    <div v-if="sent" class="sent" role="status">
      <span class="sent-title">Sent to Anthropic</span>
      <span class="sent-id">Feedback ID {{ sent }}</span>
    </div>
    <form v-else class="form" @submit.prevent="send">
      <textarea
        v-model="draft"
        aria-label="Your feedback"
        autofocus
        class="words"
        placeholder="What happened, or what you would like"
        @keydown.enter.meta.prevent="send"
      />
      <div class="foot">
        <span class="said" :data-failed="!!failure" role="status">
          {{
            failure
              ? `It did not send, so your words are still here. ${failure}`
              : "This goes to Anthropic, so leave out anything private."
          }}
        </span>
        <Button :disabled="isSending || !draft.trim()" kbd="⌘↵" type="submit" variant="primary">
          {{ isSending ? "Sending" : "Send" }}
        </Button>
      </div>
    </form>
  </ConversationSheetFrame>
</template>

<style scoped>
.form {
  @apply flex min-h-0 flex-1 flex-col gap-2.5 px-4 pt-3.5 pb-4;
}

.words {
  @apply m-0 box-border min-h-0 w-full flex-1 resize-none rounded-lg border-0 bg-surface-raised px-3 py-2 ink-text-body text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring;
}

.foot {
  @apply flex flex-none items-center gap-2.5;
}

.said {
  @apply min-w-0 flex-1 ink-text-caption text-pretty text-ink-secondary;
}

.said[data-failed="true"] {
  @apply text-danger;
}

.sent {
  @apply flex flex-1 flex-col items-center justify-center gap-1.5 p-6 text-center;
}

.sent-title {
  @apply ink-text-small font-medium;
}

.sent-id {
  @apply font-mono ink-text-caption text-ink-secondary;
}
</style>

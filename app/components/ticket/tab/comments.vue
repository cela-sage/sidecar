<script lang="ts" setup>
import type { TaskMeta } from "~/utils/workstream/look";

const { meta } = defineProps<{ meta: TaskMeta }>();

const ticket = $ticket();
const draft = ref("");
const isSending = ref(false);
const failure = ref<string>();
const scroller = useTemplateRef<HTMLElement>("scroller");

const send = async (): Promise<void> => {
  const text = draft.value.trim();
  if (!text || isSending.value) return;
  isSending.value = true;
  failure.value = undefined;
  failure.value = await ticket.comment(text);
  if (!failure.value) draft.value = "";
  isSending.value = false;
};

watch(
  () => ticket.comments.length,
  () => void nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight })),
  { immediate: true },
);
</script>

<template>
  <section class="comments" aria-label="Comments on this ticket">
    <div ref="scroller" class="list">
      <p v-if="!ticket.comments.length" class="state">
        A comment tells whoever builds this ticket how to do it, on top of its description.
      </p>
      <article v-for="one in ticket.comments" :key="one.at" class="comment">
        <time class="at ink-text-meta" :datetime="one.at">{{ When.stamp(one.at) }}</time>
        <MarkdownMessage :value="one.text" />
      </article>
    </div>
    <TicketComposer
      v-model="draft"
      class="composer"
      :error="failure"
      :is-busy="isSending"
      label="Comment on this ticket"
      :meta="meta"
      @send="send"
    />
  </section>
</template>

<style scoped>
.comments {
  @apply flex min-h-0 flex-1 flex-col;
}

.list {
  @apply mx-auto flex min-h-0 w-full max-w-190 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4;
}

.comment {
  @apply flex flex-none flex-col gap-1 rounded-lg bg-surface-raised px-3 py-2 ink-text-body;
}

.state {
  @apply state-line text-center;
}

.at {
  @apply text-ink-secondary;
}

.composer {
  @apply mx-auto w-full max-w-190;
}
</style>

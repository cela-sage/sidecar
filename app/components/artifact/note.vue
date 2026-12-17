<script lang="ts" setup>
import { Button, ErrorLine, Icon } from "@cela/design";
import type { FastModelReply, FastModelRequest } from "~~/shared/types/models";
import type { ArtifactReviewReply, ReviewThread } from "~~/shared/types/artifact";

const {
  live = true,
  notice,
  slug,
  thread,
} = defineProps<{
  live?: boolean;
  notice?: string;
  slug: string;
  thread?: ReviewThread;
}>();

defineEmits<{ reload: [] }>();

const prompt = $prompt();
const sc = useSidecar();
const draft = ref("");
const busy = ref<"ask" | "reply" | "resolve">();

const quote = computed(() => thread?.anchor?.quote || thread?.anchor?.text);
const label = computed(() => thread?.anchor?.label);
const body = computed(() => thread?.body ?? "");
const replies = computed<Array<{ at: string; by: string; id: string; text: string }>>(() =>
  (thread?.replies ?? []).map((row) => ({ at: row.at, by: row.by, id: row.id, text: row.body })),
);

const failure = ref<string>();
watch(busy, (now) => {
  if (now) failure.value = undefined;
});

// A note that did not send says so at the card's foot, and the line goes once the next press starts.
const showFailure = (error: unknown): void => {
  failure.value = withNextStep(failReason(error) ?? "That note could not be sent", "Send it again in a moment.");
};

const filePath = (): string | undefined => {
  return sc.artifact.value?.path;
};

const elementPath = (): string | undefined => {
  return thread?.anchor?.sel;
};

const elementText = (): string => {
  return thread?.anchor?.text || quote.value || "";
};

const modelContext = (): string => {
  return [elementText(), elementPath(), filePath()].filter(Boolean).join("\n");
};

const refresh = async (threads: ReviewThread[]): Promise<void> => {
  if (!sc.artifact.value) return;
  sc.artifact.value = { ...sc.artifact.value, threads };
};

// The comment may have gone to Claude already, so the answer waits in the prompt on its own.
const onReply = async (text: string): Promise<void> => {
  if (busy.value) return;
  busy.value = "reply";
  try {
    prompt.attach({ label: `Reply to note ${thread?.n ?? ""} of ${slug}`, text });
    const id = thread?.id;
    if (id) {
      const got = await $fetch<ArtifactReviewReply>(`/api/artifacts/${slug}/review`, {
        body: { action: "reply", body: text, by: "user", id },
        method: "POST",
      });
      await refresh(got.threads);
    }
    draft.value = "";
  } catch (error) {
    showFailure(error);
  } finally {
    busy.value = undefined;
  }
};

const ask = async (): Promise<void> => {
  if (busy.value) return;
  busy.value = "ask";
  const history = replies.value.map((row): { role: "assistant" | "user"; text: string } => ({
    role: row.by === "user" ? "user" : "assistant",
    text: row.text,
  }));
  try {
    const request = {
      context: modelContext(),
      history: [{ role: "user", text: body.value }, ...history],
      instruction: draft.value.trim() || body.value,
      selection: elementText(),
      task: "chat",
    } satisfies FastModelRequest;
    const reply = await $fetch<FastModelReply>("/api/models/fast", { body: request, method: "POST" });
    const said = reply.kind === "answer" ? reply.text : reply.replacement;
    const by = reply.by;
    const id = thread?.id;
    if (id) {
      const got = await $fetch<ArtifactReviewReply>(`/api/artifacts/${slug}/review`, {
        body: { action: "reply", body: said, by, id },
        method: "POST",
      });
      await refresh(got.threads);
    }
    draft.value = "";
  } catch (error) {
    showFailure(error);
  } finally {
    busy.value = undefined;
  }
};

const resolve = async (): Promise<void> => {
  if (busy.value) return;
  busy.value = "resolve";
  try {
    const id = thread?.id;
    if (id) {
      const got = await $fetch<ArtifactReviewReply>(`/api/artifacts/${slug}/review`, {
        body: { action: "resolve", id },
        method: "POST",
      });
      await refresh(got.threads);
    }
  } catch (error) {
    showFailure(error);
  } finally {
    busy.value = undefined;
  }
};
</script>

<template>
  <div class="card" data-region="comment-card" :data-busy="busy" :data-live="live">
    <p v-if="label" class="where mono-meta">{{ label }}</p>
    <blockquote v-if="quote" class="quote">{{ quote }}</blockquote>
    <MarkdownMessage class="body" :value="body" />

    <div v-for="row in replies" :key="row.id" class="reply" data-region="comment-reply" :data-by="row.by">
      <span class="who mono-meta">{{ row.by }}</span>
      <MarkdownMessage class="body" :value="row.text" />
    </div>

    <p v-if="notice" class="notice" role="status"><Icon name="check" :size="12" />{{ notice }}</p>

    <ArtifactCompose v-model="draft" :disabled="!!busy" placeholder="Reply…" @save="onReply" />

    <ErrorLine v-if="failure && !busy" class="failed" :text="failure" />
    <footer>
      <Button :disabled="!!busy" size="sm" @click="ask">Ask AI</Button>
      <Button :disabled="!!busy" size="sm" variant="ghost" @click="resolve">Resolve</Button>
    </footer>
  </div>
</template>

<style scoped>
.failed {
  @apply mt-2;
}

.card {
  @apply flex w-70 flex-col gap-2.5 rounded-lg border border-line bg-surface-raised px-3.5 py-3 [--ink-fill:var(--surface)];
}

.notice {
  @apply m-0 flex items-center gap-1.5 ink-text-caption text-success;
}

.card[data-busy] {
  @apply opacity-72;
}

.where {
  @apply m-0 text-ink-tertiary;
}

.quote {
  @apply quote;
}

.body {
  @apply m-0 min-w-0;
}

.reply {
  @apply flex min-w-0 flex-col gap-1;
}

/* Not a list of models, so a reply saved by one no longer used keeps its look. */
.reply:not([data-by="user"]) {
  @apply border-l-2 border-l-line-strong pl-2;
}

.who {
  @apply text-ink-tertiary;
}

footer {
  @apply flex flex-wrap gap-1;
}
</style>

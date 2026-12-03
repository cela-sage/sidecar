<script lang="ts" setup>
import { Check, Zap } from "@lucide/vue";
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

const chrome = useChrome();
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

const toastFail = (error: unknown): void => {
  chrome.toast(failReason(error) ?? "That note could not be sent", "destructive");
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
    toastFail(error);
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
    toastFail(error);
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
    toastFail(error);
  } finally {
    busy.value = undefined;
  }
};
</script>

<template>
  <UiSurface class="card" data-region="comment-card" pad="none" variant="raised" :data-busy="busy" :data-live="live">
    <p v-if="label" class="where mono-meta">{{ label }}</p>
    <blockquote v-if="quote" class="quote">{{ quote }}</blockquote>
    <Prose class="body" :value="body" />

    <div v-for="row in replies" :key="row.id" class="reply" data-region="comment-reply" :data-by="row.by">
      <span class="who mono-meta">{{ row.by }}</span>
      <Prose class="body" :value="row.text" />
    </div>

    <UiFieldMessage v-if="notice" tone="success">{{ notice }}</UiFieldMessage>

    <ArtifactCompose v-model="draft" :disabled="!!busy" placeholder="Reply…" @save="onReply" />

    <footer>
      <UiIconButton :icon="Zap" label="Ask AI" size="xs" :disabled="!!busy" @click="ask">Ask AI</UiIconButton>
      <UiIconButton :icon="Check" label="Resolve" size="xs" :disabled="!!busy" @click="resolve">Resolve</UiIconButton>
    </footer>
  </UiSurface>
</template>

<style scoped>
.card {
  @apply flex w-70 flex-col gap-2.5 px-3.5 py-3;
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
  @apply border-l-2 border-l-success pl-2;
}

.who {
  @apply text-ink-tertiary;
}

footer {
  @apply flex flex-wrap gap-1;
}
</style>

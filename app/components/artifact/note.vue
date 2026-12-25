<script lang="ts" setup>
import { Button, ErrorLine, Icon } from "@cela/design";
import type { ReviewThread } from "~~/shared/types/artifact";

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

const { draft } = $composer();
const sidecar = $sidecar();
const { run: askModel } = useAction(api.model.fast);
const { run: review } = useAction(api.artifact.review);
const words = ref("");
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

const elementText = (): string => thread?.anchor?.text || quote.value || "";

const modelContext = (): string =>
  [elementText(), thread?.anchor?.sel, sidecar.artifact?.path].filter(Boolean).join("\n");

const save = async (more: { action: "reply"; body: string; by: string } | { action: "resolve" }): Promise<void> => {
  if (!thread) return;
  const { threads } = await review(slug, { ...more, id: thread.id });
  if (sidecar.artifact) sidecar.artifact = { ...sidecar.artifact, threads };
};

// One press at a time, whose failure stays at the card's foot.
const during = async (press: NonNullable<typeof busy.value>, work: () => Promise<void>): Promise<void> => {
  if (busy.value) return;
  busy.value = press;
  await work().catch(showFailure);
  busy.value = undefined;
};

// The comment may have gone to Claude already, so the answer waits in the prompt on its own.
const onReply = (text: string): Promise<void> =>
  during("reply", async () => {
    draft.attach({ label: `Reply to note ${thread?.n ?? ""} of ${slug}`, text });
    await save({ action: "reply", body: text, by: "user" });
    words.value = "";
  });

const ask = (): Promise<void> =>
  during("ask", async () => {
    const history = replies.value.map((row): { role: "assistant" | "user"; text: string } => ({
      role: row.by === "user" ? "user" : "assistant",
      text: row.text,
    }));
    const reply = await askModel({
      context: modelContext(),
      history: [{ role: "user", text: body.value }, ...history],
      instruction: words.value.trim() || body.value,
      selection: elementText(),
      task: "chat",
    });
    await save({ action: "reply", body: reply.kind === "answer" ? reply.text : reply.replacement, by: reply.by });
    words.value = "";
  });

const resolve = (): Promise<void> => during("resolve", () => save({ action: "resolve" }));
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

    <p v-if="notice" class="notice" role="status">
      <Icon name="check" :size="12" />
      {{ notice }}
    </p>

    <ArtifactCompose v-model="words" :disabled="!!busy" placeholder="Reply…" @save="onReply" />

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

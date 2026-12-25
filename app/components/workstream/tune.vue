<script lang="ts" setup>
import { Button, ErrorLine, IconButton, Tooltip } from "@cela/design";

export type TunePhase = "typed" | "tuning" | "proposed" | "split";

const {
  error,
  phase,
  proposal = "",
  scope,
  sections = [],
  words,
} = defineProps<{
  error?: string;
  phase: TunePhase;
  proposal?: string;
  scope: string;
  sections?: string[];
  words?: [number, number];
}>();

const instruction = defineModel<string>({ default: "" });

const emit = defineEmits<{ cancel: []; discard: []; keep: []; stop: []; tune: [] }>();

const field = useTemplateRef<HTMLTextAreaElement>("field");
const card = useTemplateRef<HTMLElement>("card");

const scopeLabel = computed(() => (phase === "split" ? `${sections.length} paragraphs` : scope));

const ESCAPE: Record<TunePhase, () => void> = {
  typed: () => emit("cancel"),
  split: () => emit("cancel"),
  tuning: () => emit("stop"),
  proposed: () => emit("discard"),
};

const onKey = (event: KeyboardEvent): void => {
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    ESCAPE[phase]();
    return;
  }
  if (event.key !== "Enter" || event.shiftKey) return;
  event.preventDefault();
  if (phase === "typed" && instruction.value.trim()) emit("tune");
  if (phase === "proposed") emit("keep");
};

const focus = (): void => {
  (field.value ?? card.value)?.focus();
};

onMounted(() => void nextTick(focus));
watch(
  () => phase,
  () => void nextTick(focus),
);
defineExpose({ focus });
</script>

<template>
  <div class="tune" data-region="tune" @keydown="onKey">
    <div v-if="phase === 'proposed'" class="proposal">{{ proposal }}</div>
    <section ref="card" class="card" role="dialog" aria-label="Tune with the assistant" tabindex="-1">
      <header class="head">
        <span class="scope ink-label">Tune · {{ scopeLabel }}</span>
        <span class="only ink-text-caption">
          {{ phase === "split" ? "one paragraph at a time" : "this paragraph only" }}
        </span>
        <span class="spacer" />
        <Tooltip label="Cancel"><IconButton icon="x" label="Cancel" size="sm" @click="emit('cancel')" /></Tooltip>
      </header>
      <div class="body">
        <template v-if="phase === 'typed'">
          <textarea
            ref="field"
            v-model="instruction"
            class="field"
            aria-label="How to tune this paragraph"
            placeholder="Shorter, and lead with what it costs you."
            rows="2"
          />
          <span class="help">
            The assistant rewrites this paragraph and nothing else, and you keep it or throw it away.
          </span>
        </template>
        <template v-else-if="phase === 'split'">
          <span class="said">
            Tune works on one paragraph at a time, and your selection runs from {{ sections[0] }} into
            {{ sections.at(-1) }}.
          </span>
          <span class="help">Narrow it to one paragraph, or tune each in turn.</span>
        </template>
        <template v-else>
          <span class="asked">{{ instruction }}</span>
          <span v-if="phase === 'tuning'" class="working">Rewriting the {{ scope }} paragraph</span>
          <span v-else class="changed ink-text-caption">
            <span class="dot" />
            1 paragraph changed
            <template v-if="words">· {{ words[0] }} to {{ words[1] }} words</template>
          </span>
        </template>
        <ErrorLine v-if="error" :text="error" />
        <footer class="actions">
          <Tooltip
            v-if="phase === 'typed' || phase === 'split'"
            :label="phase === 'split' ? 'Select one paragraph to tune it' : 'Rewrites the selected paragraph'"
          >
            <Button
              data-flow="tune-go"
              kbd="↵"
              :disabled="phase === 'split' || !instruction.trim()"
              size="sm"
              @click="emit('tune')"
            >
              Tune
            </Button>
          </Tooltip>
          <Button v-if="phase === 'tuning'" kbd="esc" size="sm" variant="secondary" @click="emit('stop')">Stop</Button>
          <template v-if="phase === 'proposed'">
            <Button data-flow="tune-discard" kbd="esc" size="sm" variant="secondary" @click="emit('discard')">
              Discard
            </Button>
            <Button data-flow="tune-keep" kbd="↵" size="sm" @click="emit('keep')">Keep</Button>
          </template>
        </footer>
      </div>
    </section>
  </div>
</template>

<style scoped>
.tune {
  @apply flex max-w-105 flex-col gap-2.5;
}

.proposal {
  @apply -mx-1 rounded-sm bg-surface-raised px-1 py-0.5 ink-text-caption font-mono leading-relaxed whitespace-pre-wrap text-ink;
}

.card {
  @apply flex flex-col overflow-hidden rounded-xl bg-surface shadow-float outline-none;
}

.head {
  @apply flex items-center gap-2 pt-2.5 pr-2 pb-1.5 pl-3.5;
}

.scope {
  @apply text-ink-tertiary;
}

.only {
  @apply rounded-full bg-surface-raised px-1.75 py-px text-ink-secondary;
}

.spacer {
  @apply flex-1;
}

.body {
  @apply flex flex-col gap-2.5 px-3.5 pt-1 pb-3.5;
}

.field {
  @apply box-border min-h-16 w-full resize-none rounded-xl border border-line-strong bg-surface-raised px-3 py-2.5 ink-text-body font-sans leading-normal text-ink outline-none;
}

.help {
  @apply ink-text-caption leading-normal text-pretty text-ink-secondary;
}

.said {
  @apply ink-text-body leading-normal text-pretty;
}

.asked {
  @apply border-l-2 border-l-line-strong pl-2 ink-text-caption leading-normal text-ink-secondary;
}

.working {
  @apply ink-breathe ink-text-body text-ink-secondary;
}

.changed {
  @apply flex items-center gap-2 text-ink-secondary;
}

.changed .dot {
  @apply size-1.5 bg-invert;
}

.actions {
  @apply flex items-center justify-end gap-2 pt-0.5;
}
</style>

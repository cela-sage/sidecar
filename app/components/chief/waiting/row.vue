<script lang="ts" setup>
import { Agent, Button, ErrorLine, IconButton } from "@cela/design";
import { askerFace } from "./face.vue";
import type { StackCard } from "~/utils/notice/card/kind";

const { card } = defineProps<{ card: StackCard }>();

const { needs, waiting } = $notice();
const { status: setup } = $setup();
const sidecar = $sidecar();

const isOpen = computed(() => waiting.opened === card.id);
const isAllShown = ref(false);
const names = $names();
const view = computed(() => AskCards.viewOf(card));
const who = computed(() => {
  const face = askerFace(card);
  return face && Agent.hue(Agent.colorOf(face));
});
const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sidecar.sessions));
const place = computed(() => {
  const asker = card.kind === "mention" ? `${card.name} in ${card.where.split(" · ").at(-1)}` : card.name;
  const job = card.speaker?.role === "OA" ? card.speaker.work : undefined;
  return [asker, job, view.value.step].filter(Boolean).join(" · ");
});
const canClear = computed(() => card.kind === "mention");
const canVisit = computed(() => !["dismiss", "setup", "stopped", "trust"].includes(card.kind));

const isSending = computed(
  () => !!needs.sending[card.id] || ("ask" in card && typeof card.ask === "object" && card.ask.isAnswering),
);
const isInstalling = computed(() => card.kind === "setup" && setup.state?.kind === "installing");
const status = computed(() => {
  if (isInstalling.value) return ["Getting it from Anthropic", ClaudeProgress.lineOf(setup.download)].join(" · ");
  if (card.kind === "stopped") return card.status;
  if (card.kind === "dismiss") return card.detail.line;
  if (card.kind === "trust") return `trust ${AskWords.trustAllows}`;
  return undefined;
});
const installFailure = computed(() =>
  setup.state?.kind === "failed" ? failSentence("It didn't install", setup.state.reason) : undefined,
);
const failure = computed(() => {
  if (card.kind === "setup") return needs.failures[card.id] ?? installFailure.value;
  if (card.kind !== "question" && card.kind !== "permission") return needs.failures[card.id];
  return (
    card.ask.refusal ?? (card.ask.isMissed ? "It didn't reach the question. Answer it in the terminal." : undefined)
  );
});

const presses = computed(() => (isInstalling.value ? [] : waiting.pressesOf(card)));
const options = computed(() => {
  const given = waiting.optionsOf(card);
  return given.length ? given : presses.value;
});
const isMulti = computed(() => card.kind === "question" && !!card.question.multi);
const isList = computed(() => QuestionAnswer.isList(options.value, isMulti.value));
const by = computed(() => (card.kind === "mention" || card.kind === "escalation" ? card.name : undefined));
const canReply = computed(() => waiting.canSay(card) && waiting.writingTo !== card.id);
const reading = computed(() => {
  if (AskCards.hidesMore(card, view.value)) return "Read it";
  return isList.value ? "Choose" : undefined;
});

const row = useTemplateRef<HTMLElement>("row");
const reveal = (): void =>
  row.value?.scrollIntoView({ behavior: Motion.isReduced() ? "auto" : "smooth", block: "nearest" });

const choose = (said: string): void => {
  if (card.kind === "question" || card.kind === "permission") waiting.pick(card, said);
  else presses.value.find(({ label }) => label === said)?.run();
};
</script>

<template>
  <article ref="row" class="row" data-region="chief-ask" :data-open="isOpen" :style="{ '--ink-who': who }">
    <ChiefWaitingFace :card="card" class="face" :size="28" />
    <div class="body">
      <div class="words">
        <button
          :aria-expanded="isOpen"
          class="headline plain-button focusable"
          type="button"
          @click="waiting.turn(card.id)"
        >
          {{ names.named(view.headline) }}
        </button>
        <button v-if="isOpen && canVisit" class="place plain-button focusable" type="button" @click="needs.open(card)">
          {{ place }}
        </button>
        <span v-else class="place">
          {{ [place, status ?? (isOpen ? undefined : (view.code ?? view.why))].filter(Boolean).join(" · ") }}
        </span>
      </div>
      <template v-if="!isOpen">
        <Button v-if="reading" size="sm" variant="secondary" @click="waiting.turn(card.id)">{{ reading }}</Button>
        <QuestionAnswers
          v-else
          :is-answering="isSending"
          :options="options"
          :question="view.headline"
          size="sm"
          :write="canReply && !options.length ? 'Write back' : undefined"
          @pick="choose"
          @write="waiting.writeBack(card.id)"
        />
      </template>
      <Transition name="grow" @after-enter="reveal">
        <div v-if="isOpen" class="whole">
          <pre v-if="view.code" class="code">{{ view.code }}</pre>
          <MarkdownMessage
            v-if="view.written"
            :cast="cast"
            class="written"
            :files-of="card.speaker?.key"
            :value="view.written"
          />
          <p v-else-if="view.why" class="why">{{ names.named(view.why) }}</p>
          <NoticeTargets
            v-if="card.kind === 'dismiss'"
            class="listed"
            :is-open="isAllShown"
            :rows="card.rows"
            @more="isAllShown = !isAllShown"
          />
          <NoticeStoppedRows
            v-if="card.kind === 'stopped' && card.lines.length > 1"
            class="listed"
            :is-mixed="card.isMixed"
            :is-open="isAllShown"
            :lines="card.lines"
            @more="isAllShown = !isAllShown"
            @open="needs.openLine"
          />
          <QuestionAnswers
            :by="by"
            class="answers"
            :is-answering="isSending"
            :is-multi="isMulti"
            :options="options"
            :question="view.headline"
            size="md"
            :write="canReply ? 'Write back' : undefined"
            @pick="choose"
            @write="waiting.writeBack(card.id)"
          />
        </div>
      </Transition>
      <ErrorLine v-if="failure" class="failed" :text="failure" />
    </div>
    <IconButton v-if="isOpen" class="close" icon="chevronUp" label="Close" size="sm" @click="waiting.close" />
    <IconButton
      v-if="canClear"
      class="close"
      :disabled="isSending"
      icon="x"
      label="Dismiss"
      size="sm"
      @click="needs.clear(card)"
    />
  </article>
</template>

<style scoped>
.row {
  @apply box-border flex min-h-14 items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-base ease-out;
}

.row[data-open="true"] {
  @apply items-start py-3;
  background: color-mix(in oklab, var(--ink-who, var(--surface-raised)) 20%, var(--surface-raised));
}

.face,
.close {
  @apply flex-none;
}

.body {
  @apply flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5;
}

.row[data-open="true"] .body {
  @apply flex-col items-start gap-0;
}

.words {
  @apply flex min-w-0 flex-[1_1_--spacing(70)] flex-col items-start;
}

.row[data-open="true"] .words {
  @apply max-w-full flex-none;
}

.headline {
  @apply border-0 bg-transparent p-0 text-left ink-text-body text-pretty wrap-break-word text-ink;
}

.row[data-open="true"] .headline {
  @apply font-medium;
}

.place {
  @apply max-w-full truncate border-0 bg-transparent p-0 text-left ink-text-small text-ink-secondary;
}

button.place:hover {
  @apply text-ink;
}

.whole {
  @apply flex w-full min-w-0 flex-col items-start;
}

.grow-enter-active {
  @apply overflow-hidden transition-[height,opacity] duration-base ease-out;
  interpolate-size: allow-keywords;
}

.grow-enter-from {
  @apply h-0 opacity-0;
}

.why {
  @apply m-0 mt-1.5 ink-text-body text-pretty text-ink-secondary;
}

.written {
  @apply mt-2 max-w-full;
}

.code {
  @apply m-0 mt-2 max-h-40 max-w-full overflow-auto rounded-md bg-surface px-3 py-2 ink-text-code whitespace-pre-wrap;
}

.answers {
  @apply self-stretch ink-text-body;
}

.listed {
  @apply mt-2 w-full;
}

.failed {
  @apply w-full;
}

.row[data-open="true"] .failed {
  @apply mt-2;
}
</style>

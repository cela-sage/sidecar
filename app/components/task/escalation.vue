<script lang="ts" setup>
import { Icon, IconButton, Tooltip } from "@cela/design";
import { useNow } from "@vueuse/core";
import type { ReviewThread } from "~~/shared/types/artifact";
import { Titles } from "~~/shared/utils/titles";
import type { Answer } from "~/stores/task";

const { thread, isSending = false } = defineProps<{ thread: ReviewThread; isSending?: boolean }>();
const emit = defineEmits<{ decide: [answer: Answer] }>();

const sc = useSidecar();
const now = useNow({ interval: 30_000 });
const words = ref("");

const ask = computed(() => thread.ask);
const decision = computed(() => ask.value?.decision);
const isAsking = computed(() => !decision.value);
const byYou = computed(() => decision.value?.who === "YOU");
const recorder = computed(() => decision.value?.recordedBy);
const isTheUsers = computed(() => byYou.value || !!recorder.value);
const settledBy = computed(() => {
  if (recorder.value) return `Settled by ${recorder.value}, on your word`;
  return byYou.value ? "Settled by you" : "Settled by the Domain Lead";
});
const what = computed(() => (ask.value?.kind === "hire" ? "Hire" : "Escalation"));
const pick = computed(() => ask.value?.verdict?.pick);

const clock = (at?: string): string =>
  at ? new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

// An ask names its speaker by title, and that conversation's seat says the role.
const speaker = (title?: string): { badge: string; token?: string; rest: string } => {
  const seat = title ? sc.sessions.value.find((one) => one.name === title)?.seat : undefined;
  const { token, rest } = title ? Titles.split(title) : { rest: "The Individual Contributor" };
  return { badge: seat?.role ?? "IC", ...(token ? { token } : {}), rest };
};

const asker = computed(() => speaker(ask.value?.from));
const judge = computed(() => speaker(ask.value?.verdict?.from ?? "[DL] the Domain Lead"));
const asked = computed(() =>
  isAsking.value ? `needs input · ${relativeAge(thread.at, now.value.getTime())}` : `asked at ${clock(thread.at)}`,
);
const later = computed(() => (decision.value ? Timeline.span(thread.at, decision.value.at) : ""));

const send = (answer: Answer): void => {
  if (!isSending) emit("decide", answer);
};

const sendWords = (): void => {
  const text = words.value.trim();
  if (text) send({ text });
};
</script>

<template>
  <section
    v-if="ask"
    class="card"
    aria-label="Escalation from the Individual Contributor"
    data-region="task-escalation"
    :data-asking="isAsking"
  >
    <header class="head">
      <span v-if="isAsking" class="needs-dot dot" />
      <Icon v-else class="check" name="check" :size="12" />
      <span class="what">{{ what }}</span>
      <span class="meta mono-meta">{{ clock(thread.at) }} · notified you</span>
      <span class="spacer" />
      <span v-if="isAsking" class="needs">Needs you</span>
      <span v-else class="settled"><Icon name="check" :size="12" />{{ settledBy }} · {{ clock(decision?.at) }}</span>
    </header>

    <div class="body">
      <div v-if="thread.anchor?.quote" class="about">
        <span v-if="thread.anchor.label" class="eyebrow mono-meta">{{ thread.anchor.label }}</span>
        <blockquote class="quote">{{ thread.anchor.quote }}</blockquote>
      </div>

      <div class="say">
        <span class="badge">{{ asker.badge }}</span>
        <div class="lines">
          <span class="by">
            <span class="title"
              ><span v-if="asker.token" class="token">[{{ asker.token }}]</span> {{ asker.rest }}</span
            >
            <span class="state mono-meta" :data-asking="isAsking">{{ asked }}</span>
          </span>
          <span class="text">{{ thread.body }}</span>
        </div>
      </div>

      <div v-if="ask.verdict" class="say">
        <span class="badge">DL</span>
        <div class="lines">
          <span class="by">
            <span class="title"
              ><span v-if="judge.token && judge.token !== 'DL'" class="token">[{{ judge.token }}]</span>
              {{ judge.rest }}</span
            >
            <span class="state mono-meta">{{ decision && !isTheUsers ? "settled it" : "judged it yours" }}</span>
          </span>
          <span class="text">{{ ask.verdict.text }}</span>
        </div>
      </div>

      <div v-if="isAsking" class="choices" role="radiogroup" aria-label="Your decision">
        <button
          v-for="(option, i) in ask.options"
          :key="option"
          class="choice plain-button focusable"
          type="button"
          role="radio"
          aria-checked="false"
          :data-picked="pick === i + 1"
          :disabled="isSending"
          @click="send({ option: i + 1 })"
        >
          <span class="radio" aria-hidden="true" />
          <span class="label">{{ option }}</span>
          <span v-if="pick === i + 1" class="pick mono-meta">Domain Lead's pick</span>
        </button>
        <div class="own" :data-typing="!!words.trim()">
          <input
            v-model="words"
            class="own-field"
            type="text"
            aria-label="Answer in your own words"
            placeholder="Or answer in your own words…"
            @keydown.enter.prevent="sendWords"
          />
          <Tooltip v-if="words.trim()" label="Send"
            ><IconButton icon="arrowUp" label="Send" size="sm" @click="sendWords"
          /></Tooltip>
        </div>
      </div>

      <template v-else-if="decision">
        <div class="say">
          <span class="badge" data-you="true">{{
            recorder ? speaker(decision.from).badge : byYou ? "YOU" : "DL"
          }}</span>
          <div class="lines">
            <span class="by">
              <span class="title">{{
                recorder ? `${recorder}, on your word` : byYou ? "You decided" : "The Domain Lead settled it"
              }}</span>
              <span class="state mono-meta">{{ clock(decision.at) }} · {{ later }} later</span>
            </span>
            <span class="text">{{ decision.text }}</span>
          </div>
        </div>
        <p class="kept">
          <Icon name="history" :size="12" />
          {{
            isTheUsers
              ? "Sent to the conversation that asked and kept in your decisions, so nobody asks it again."
              : "Sent to the conversation that asked and kept in the workstream's history."
          }}
        </p>
      </template>
    </div>
  </section>
</template>

<style scoped>
.card {
  @apply overflow-hidden rounded-xl border border-line-strong bg-surface;
}

.card[data-asking="true"] {
  @apply border-danger;
}

.head {
  @apply flex items-center gap-2 border-b border-b-line bg-surface-raised py-2.25 pr-3 pl-3.5;
}

.needs-dot {
  @apply size-1.75 flex-none bg-danger;
}

.check {
  @apply flex-none text-ink;
}

.what {
  @apply flex-none ink-text-body font-medium;
}

.meta {
  @apply min-w-0 truncate text-ink-secondary;
}

.spacer {
  @apply flex-1;
}

.needs,
.settled {
  @apply box-border inline-flex h-5.5 flex-none items-center gap-1.25 rounded-full border bg-surface px-2.25 ink-text-caption font-medium;
}

.needs {
  @apply border-danger text-danger;
}

.settled {
  @apply border-line-strong text-ink;
}

.body {
  @apply flex flex-col gap-3 px-3.5 pt-3 pb-3.5;
}

.about {
  @apply flex flex-col gap-1.5;
}

.eyebrow {
  @apply text-ink-tertiary;
}

.quote {
  @apply m-0 rounded-r-md border-l-2 border-l-line-strong bg-surface-raised px-2.5 py-1.5 ink-text-caption leading-normal text-ink-secondary italic;
}

.say {
  @apply flex gap-2.5;
}

.badge {
  @apply inline-flex size-5.5 flex-none items-center justify-center rounded-full bg-surface-raised ink-text-meta font-medium text-ink;
}

.badge[data-you="true"] {
  @apply box-border border border-line-strong bg-surface ink-text-meta font-medium text-ink;
}

.lines {
  @apply flex min-w-0 flex-1 flex-col gap-0.75;
}

.by {
  @apply flex min-w-0 items-center gap-2;
}

.title {
  @apply min-w-0 truncate ink-text-caption font-medium;
}

.token {
  @apply font-medium text-ink-secondary;
}

.state {
  @apply flex-none text-ink-secondary;
}

.state[data-asking="true"] {
  @apply text-danger;
}

.text {
  @apply ink-text-body leading-relaxed text-pretty whitespace-pre-line;
}

.choices {
  @apply flex flex-col gap-1.5 pl-8;
}

.choice {
  @apply flex items-center gap-2.5 rounded-xl border border-line bg-transparent px-3 py-2.25 text-left text-ink transition-colors duration-quick ease-out;
}

.choice[data-picked="true"] {
  @apply border-line-strong bg-surface;
}

@media (hover: hover) and (pointer: fine) {
  .choice:hover {
    @apply bg-surface-raised;
  }
}

.radio {
  @apply box-border size-4 flex-none rounded-full border-2 border-line-strong;
}

.label {
  @apply flex-1 ink-text-body leading-snug;
}

.choice[data-picked="true"] .label {
  @apply font-medium;
}

.pick {
  @apply flex-none rounded-full bg-surface-raised px-1.75 py-0.5 tracking-wider text-ink-secondary normal-case;
}

.own {
  @apply flex items-end gap-2 rounded-xl border border-dashed border-line-strong;
}

.own[data-typing="true"] {
  @apply border-solid border-line-strong bg-surface-raised py-1.5 pr-1.5;
}

.own-field {
  @apply h-9.5 min-w-0 flex-1 border-0 bg-transparent px-3 ink-text-body text-ink outline-none;
}

.own[data-typing="true"] .own-field {
  @apply h-7.5;
}

.kept {
  @apply m-0 flex items-center gap-2 pl-8 ink-text-caption leading-normal text-ink-secondary;
}
</style>

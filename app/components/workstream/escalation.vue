<script lang="ts" setup>
import { Icon, IconButton, QuestionCard, Quote, Tooltip } from "@cela/design";
import { useNow } from "@vueuse/core";
import type { ReviewThread } from "~~/shared/types/artifact";
import type { Decision } from "~~/shared/api/workstream";

const {
  error,
  thread,
  isSending = false,
} = defineProps<{ error?: string; thread: ReviewThread; isSending?: boolean }>();
const emit = defineEmits<{ decide: [answer: Decision] }>();

const sidecar = $sidecar();
const now = useNow({ interval: 30_000 });
const words = ref("");

const ask = computed(() => thread.ask);
const decision = computed(() => ask.value?.decision);
const isAsking = computed(() => !decision.value);
const byYou = computed(() => decision.value?.who === "YOU");
const recorder = computed(() => decision.value?.recordedBy);
const isTheUsers = computed(() => byYou.value || !!recorder.value);
const what = computed(() => (ask.value?.kind === "hire" ? "Hire" : "Escalation"));
const pick = computed(() => ask.value?.verdict?.pick);
const judgedBy = computed(() => Workstreams.settlerOf(ask.value?.verdict?.who));
const settledBy = computed(() => Workstreams.settlerOf(decision.value?.who));
const options = computed(() =>
  (ask.value?.options ?? []).map((label, at) =>
    pick.value === at + 1 ? { label, reason: `${ROLE_NAME[judgedBy.value]}'s pick` } : { label },
  ),
);

interface Speaking {
  title?: string;
  nobody: string;
}

// An ask names its speaker by title, and that conversation's seat says the role.
const speaker = ({ title, nobody }: Speaking): { badge: string; name: string } => {
  const session = title ? sidecar.sessions.find((one) => one.name === title) : undefined;
  return { badge: session?.seat?.role ?? "IC", name: session?.agent?.name ?? title ?? nobody };
};

const asker = computed(() => speaker({ title: ask.value?.from, nobody: "The Individual Contributor" }));
const judge = computed(() => speaker({ title: ask.value?.verdict?.from, nobody: `The ${ROLE_NAME[judgedBy.value]}` }));
const asked = computed(() =>
  isAsking.value ? `Needs input · ${When.age(thread.at, now.value)}` : `Asked at ${When.clock(thread.at)}`,
);
const later = computed(() => (decision.value ? Timeline.span(thread.at, decision.value.at) : ""));

const send = (answer: Decision): void => {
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
      <span class="meta ink-text-caption">{{ When.clock(thread.at) }} · notified you</span>
      <span class="spacer" />
      <span v-if="isAsking" class="needs">Needs you</span>
      <span v-else class="settled">
        <Icon name="check" :size="12" />
        {{ decision && Tasks.settledBy(decision) }} · {{ When.clock(decision?.at) }}
      </span>
    </header>

    <div class="body">
      <div v-if="thread.anchor?.quote" class="about">
        <span v-if="thread.anchor.label" class="eyebrow ink-label">{{ thread.anchor.label }}</span>
        <Quote>{{ thread.anchor.quote }}</Quote>
      </div>

      <div v-if="!isAsking" class="say">
        <span class="badge">{{ asker.badge }}</span>
        <div class="lines">
          <span class="by">
            <span class="title">{{ asker.name }}</span>
            <span class="state ink-text-caption" :data-asking="isAsking">{{ asked }}</span>
          </span>
          <span class="text">{{ thread.body }}</span>
        </div>
      </div>

      <QuestionCard
        v-if="isAsking"
        class="question"
        :error="error"
        :kicker="`${asker.name} asks`"
        :options="options"
        other=""
        :question="thread.body"
        @pick="(at) => typeof at === 'number' && send({ option: at + 1 })"
      />

      <div v-if="ask.verdict" class="say">
        <span class="badge">{{ judgedBy }}</span>
        <div class="lines">
          <span class="by">
            <span class="title">{{ judge.name }}</span>
            <span class="state ink-text-caption">{{ decision && !isTheUsers ? "Settled it" : "Recommends" }}</span>
          </span>
          <span class="text">{{ ask.verdict.text }}</span>
        </div>
      </div>

      <div v-if="isAsking" class="choices">
        <div class="own" :data-typing="!!words.trim()">
          <input
            v-model="words"
            class="own-field"
            type="text"
            aria-label="Answer in your own words"
            placeholder="Or answer in your own words…"
            @keydown.enter.prevent="sendWords"
          />
          <Tooltip v-if="words.trim()" label="Send">
            <IconButton icon="arrowUp" label="Send" size="sm" @click="sendWords" />
          </Tooltip>
        </div>
      </div>

      <template v-else-if="decision">
        <div class="say">
          <span class="badge" data-you="true">
            {{ recorder ? speaker({ title: decision.from, nobody: "" }).badge : byYou ? "YOU" : settledBy }}
          </span>
          <div class="lines">
            <span class="by">
              <span class="title">
                {{
                  recorder
                    ? `${recorder}, on your word`
                    : byYou
                      ? "You decided"
                      : `The ${ROLE_NAME[settledBy]} settled it`
                }}
              </span>
              <span class="state ink-text-caption">{{ When.clock(decision.at) }} · {{ later }} later</span>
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
  @apply flex flex-col gap-1.5;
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

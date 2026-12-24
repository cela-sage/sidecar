<script lang="ts" setup>
import { Agent, AgentAvatar, Button, ErrorLine, Icon, Tooltip } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { StackCard } from "~/utils/notice/cards";

const { card, isHeard } = defineProps<{ card: StackCard; isHeard: boolean }>();

const needs = $needs();
const round = $round();
const logins = $logins();
const isAllShown = ref(false);

const view = computed(() => AskCards.viewOf(card));
const face = computed(() => card.speaker && agentOf(card.speaker));
const color = computed(() => face.value && Agent.hue(Agent.colorOf(face.value)));
const place = computed(() => (card.kind === "mention" ? card.where.split(" · ").at(-1) : undefined));
const canOpen = computed(() => !["dismiss", "login", "stopped"].includes(card.kind));

const isSending = computed(
  () => !!needs.sending[card.id] || ("ask" in card && typeof card.ask === "object" && card.ask.isAnswering),
);
const status = computed(() => {
  if (card.kind === "login" && logins.isSigning) return "Finish in your browser";
  if (card.kind === "stopped") return card.status;
  if (card.kind === "dismiss") return card.detail.line;
  return undefined;
});
const failure = computed(() => {
  if (card.kind === "login") return logins.failure;
  if (card.kind !== "question" && card.kind !== "permission") return needs.failures[card.id];
  return (
    card.ask.refusal ?? (card.ask.isMissed ? "It didn't reach the question. Answer it in the terminal." : undefined)
  );
});

const isLettered = computed(() => round.isLettered(card));
const presses = computed(() => (card.kind === "login" && logins.isSigning ? [] : round.pressesOf(card)));
const question = computed(() => ({
  closed: true as const,
  options: round.optionsOf(card),
  question: view.value.headline,
  ...(card.kind === "question" && card.question.multi ? { multi: true as const } : {}),
}));
const canReply = computed(() => !isHeard && round.canSay(card));

const choose = (said: string): void => {
  if (card.kind === "question" || card.kind === "permission") round.pick(card, said);
  else presses.value.find(({ label }) => label === said)?.run();
};
</script>

<template>
  <ConversationBubble class="ask" is-rich side="theirs" :style="{ '--who': color }">
    <div class="says">
      <AgentAvatar v-if="face" class="face" :size="36" v-bind="face" />
      <span v-else class="glyph"><Icon name="key" /></span>
      <div class="words">
        <component
          :is="canOpen ? 'button' : 'div'"
          class="head"
          :class="{ 'plain-button focusable': canOpen }"
          :type="canOpen ? 'button' : undefined"
          @click="canOpen && needs.open(card)"
        >
          {{ card.name }}
          <span v-if="place" class="place">in {{ place }}</span>
          <span v-if="view.step" class="place">· {{ view.step }}</span>
        </component>
        <h3 class="headline">{{ view.headline }}</h3>
        <pre v-if="view.code" class="code">{{ view.code }}</pre>
        <p v-if="view.why" class="why">{{ view.why }}</p>
        <NoticeTargets
          v-if="card.kind === 'dismiss'"
          class="rows"
          :is-open="isAllShown"
          :rows="card.rows"
          @more="isAllShown = !isAllShown"
        />
        <NoticeStoppedRows
          v-if="card.kind === 'stopped' && card.lines.length > 1"
          class="rows"
          :is-mixed="card.isMixed"
          :is-open="isAllShown"
          :lines="card.lines"
          @more="isAllShown = !isAllShown"
          @open="needs.openLine"
        />
        <QuestionOptions
          v-if="isLettered"
          class="lettered"
          :is-answering="isSending"
          is-bare
          :question="question"
          @pick="choose"
        />
        <div v-if="(!isLettered && presses.length) || canReply" class="answers">
          <template v-if="!isLettered">
            <Tooltip
              v-for="(one, at) in presses"
              :key="one.label"
              :label="one.reason ?? ''"
              :open="one.reason ? undefined : false"
            >
              <Button :disabled="isSending" :variant="at ? 'secondary' : 'primary'" @click="one.run">{{
                one.label
              }}</Button>
            </Tooltip>
          </template>
          <Button v-if="canReply" variant="secondary" @click="round.speak('asker')">Write back</Button>
        </div>
        <p v-if="status" class="status" role="status">{{ status }}</p>
        <ErrorLine v-if="failure" class="failed" :text="failure" />
      </div>
    </div>
  </ConversationBubble>
</template>

<style scoped>
.ask {
  @apply px-5 py-4;
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}

.says {
  @apply flex items-start gap-3;
}

.face,
.glyph {
  @apply flex-none;
}

.glyph {
  @apply grid size-9 place-items-center rounded-full bg-surface text-ink-secondary;
}

.words {
  @apply flex min-w-0 flex-col items-start;
}

.head {
  @apply flex flex-wrap gap-x-1 border-0 bg-transparent p-0 text-left ink-text-small text-ink-secondary;
}

button.head:hover {
  @apply text-ink;
}

.headline {
  @apply m-0 ink-text-subheading text-pretty wrap-break-word;
}

.why {
  @apply m-0 mt-0.5 line-clamp-4 ink-text-body text-pretty text-ink-secondary;
}

.code {
  @apply m-0 mt-2 max-h-40 max-w-full overflow-auto rounded-md bg-surface px-3 py-2 ink-text-code whitespace-pre-wrap;
}

.rows {
  @apply mt-2 w-full;
}

/* An option's letter stands under the first letter of the question. */
.lettered {
  @apply mt-1.5 -ml-2;
}

.answers {
  @apply mt-3 flex flex-wrap gap-2;
}

.failed {
  @apply mt-2;
}

.status {
  @apply m-0 mt-2 ink-text-small text-ink-secondary;
}
</style>

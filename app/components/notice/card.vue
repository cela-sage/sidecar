<script lang="ts" setup>
import { AgentAvatar, Button, ErrorLine, Icon, IconButton, Tooltip } from "@cela/design";
import { useResizeObserver } from "@vueuse/core";
import { agentOf } from "~/components/channel/face.vue";
import type { LoginMethod } from "~~/shared/types/account";
import { isApproving } from "~~/shared/types/permission";
import type { Choice, DismissCard, StackCard } from "~/utils/notice/cards";

const NO_TIP = "Stops it, and the agent hears no";
const APPROVE_TIP = "Retries it now, or when its turn ends, and auto mode checks it again";
const OTHER = "Other, type your own answer";
const OWN_WORDS = "Or answer in your own words…";
const SIGNING = "Finish in your browser. This goes when the login lands.";
const METHODS: Record<string, LoginMethod> = { "Claude account": "claudeai", Console: "console" };

const { card } = defineProps<{ card: StackCard }>();
const stack = $noticeStack();
const logins = $logins();
const failure = computed(() => stack.failures[card.id]);

const text = useTemplateRef<HTMLElement>("text");
const isClipped = ref(false);
const isGated = computed(() => card.kind === "permission" || card.kind === "blocked");
const isRead = computed(() => (card.kind === "permission" || card.kind === "blocked") && !!stack.read[card.ref]);
const hasReadAll = computed(() => isGated.value && isClipped.value && !isRead.value);
const isList = computed(() => card.kind === "stopped" && card.lines.length > 1);
const askOf = computed(() => (card.kind === "question" || card.kind === "permission" ? card.ask : undefined));
const isMissed = computed(() => !!askOf.value?.isMissed);
const lines = computed(() => (isGated.value || isMissed.value ? 3 : 4));
const isExpanded = computed(() => !!stack.expanded[card.id]);
const isExpandable = computed(() => !isGated.value && (isExpanded.value || isClipped.value));
const isFolded = computed(() => hasReadAll.value || (card.kind === "mention" && isClipped.value && !isExpanded.value));

const isAnswering = computed(() => {
  if (card.kind === "escalation") return !!stack.deciding[card.id];
  if (card.kind === "dismiss") return !!stack.dismissing[card.id];
  if (card.kind === "stopped") return card.isSending;
  return (card.kind === "question" || card.kind === "permission") && card.ask.isAnswering;
});

const closeTip = computed(() => {
  if (card.kind === "mention") return "Hide, and it stays on its thread until you answer";
  if (card.kind === "login") return "Hide, and the conversations stay stopped until you sign in";
  if (card.kind === "blocked") return "Hide, and it stays in Recently blocked";
  if (card.kind === "stopped") return "Hide, and nothing is sent";
  if (card.kind === "dismiss") return "Hide, and nothing is removed";
  return card.kind === "escalation" ? "Hide, and it still waits on you" : "Hide, and the agent stays stopped";
});

const kicker = computed(() => {
  if (!card.speaker) return card.where ? `${card.name}, ${card.where}` : card.name;
  if (card.kind === "mention")
    return card.raise.finished ? `${card.name} finished, in ${card.where}` : `${card.name} asks, in ${card.where}`;
  return "tag" in card && card.tag
    ? `${card.tag} from ${card.name}, in ${card.where}`
    : `${card.name}, in ${card.where}`;
});

const choices = computed<Choice[]>(() => {
  if (card.kind === "question") return card.question.options.map((one) => ({ label: one.label, tip: one.description }));
  if (card.kind === "permission")
    return card.options.map((one, at) => ({
      label: one.label,
      tip: one.description ?? (one.label === "No" ? NO_TIP : undefined),
      isInk: at === 0 && !card.question.line,
      isAsleep: hasReadAll.value && one.label.startsWith("Allow"),
    }));
  if (card.kind === "blocked")
    return isApproving(card.row.state)
      ? []
      : [{ label: "Approve", tip: APPROVE_TIP, isInk: true, isAsleep: hasReadAll.value }];
  if (card.kind === "escalation") return card.options.map((label) => ({ label }));
  if (card.kind === "stopped")
    return card.pressable.length
      ? [{ label: card.act, tip: "Sends continue, as if you typed it", isInk: true, isAsleep: card.isSending }]
      : [];
  if (card.kind === "login") return logins.isSigning ? [] : Object.keys(METHODS).map((label) => ({ label }));
  if (card.kind === "dismiss") return card.options.map((label) => dismissChoice(card, label));
  return [{ label: "Open", isInk: true }];
});

const dismissChoice = (one: DismissCard, label: string): Choice => {
  if (label === "No") return { label, tip: "Drops it, and the agent hears no" };
  const { rows, removed } = one.detail;
  const left = rows.flatMap((row) => (row.gone ? [] : row.goes)).filter((key) => !removed.includes(key)).length;
  return { label, isInk: true, isTouch: true, tip: `Asks for your fingerprint, then removes the ${left} left` };
};

const hint = computed(() => {
  if (card.kind === "question") return card.question.closed ? undefined : OTHER;
  return card.kind === "escalation" ? OWN_WORDS : undefined;
});

const status = computed(() => {
  if (card.kind === "login")
    return logins.isSigning ? SIGNING : logins.failure && `The sign-in failed: ${logins.failure}`;
  return card.kind === "escalation" && isAnswering.value ? "Answering it" : stack.lineOf(card);
});

const picked = computed(() => {
  if (card.kind === "question") return card.ask.picks[card.question.question];
  return card.kind === "permission" ? Object.values(card.ask.picks)[0] : undefined;
});

const pick = (label: string): void => {
  if (card.kind === "blocked") void stack.approve(card);
  else if (card.kind === "question" || card.kind === "permission") void stack.answer(card, label);
  else if (card.kind === "escalation") void stack.decide(card, { pick: label });
  else if (card.kind === "login") void stack.signIn(card, METHODS[label] ?? "claudeai");
  else if (card.kind === "stopped") void stack.continueAll(card);
  else if (card.kind === "dismiss") void stack.dismiss(card, label);
  else stack.open(card);
};

const send = (words: string): void => {
  if (card.kind === "question") void stack.answer(card, words);
  else if (card.kind === "escalation") void stack.decide(card, { text: words });
};

const measure = (): void => {
  if (!text.value) return;
  isClipped.value = text.value.scrollHeight > text.value.clientHeight + 1;
  if (!isExpanded.value) stack.measure(card.id, Math.max(text.value.scrollHeight - text.value.clientHeight, 0));
};

const expand = (): void => {
  if (window.getSelection()?.toString()) return;
  if (card.kind === "permission" || card.kind === "blocked") {
    if (hasReadAll.value) stack.readAll(card);
    return;
  }
  if (isExpandable.value) stack.toggle(card.id);
};

useResizeObserver(text, measure);
watch(
  () => card.text,
  () => void nextTick(measure),
);
onMounted(measure);
</script>

<template>
  <article
    class="card ink-question"
    :aria-label="`${card.name}, ${card.where}: ${card.text}`"
    :data-card="card.id"
    :data-kind="card.kind"
    data-region="notice-card"
  >
    <div class="ink-question__kicker kicker">
      <AgentAvatar v-if="card.speaker" v-bind="agentOf(card.speaker)" :size="16" state="needs" />
      <Icon v-else :name="card.kind === 'stopped' ? 'cloudOff' : 'key'" :size="14" />
      <span class="who">{{ kicker }}</span>
      <time class="at" :datetime="card.at">{{ When.stamp(card.at) }}</time>
      <Tooltip :label="closeTip"><IconButton icon="x" label="Hide" size="sm" @click="stack.hide(card.id)" /></Tooltip>
    </div>
    <div
      v-if="isGated"
      :aria-label="isRead ? 'All of what it approves' : undefined"
      class="command"
      :data-expandable="hasReadAll"
      :data-read="isRead"
      :role="isRead ? 'group' : undefined"
      :tabindex="isRead ? 0 : undefined"
      @click="expand"
    >
      <span ref="text" class="command-text" :data-read="isRead" :style="{ '--lines': lines }">{{ card.text }}</span>
    </div>
    <h3
      v-else
      ref="text"
      class="title"
      :data-expandable="isExpandable"
      :data-open="isExpanded"
      :style="{ '--lines': lines }"
      @click="expand"
    >
      {{ card.text }}
    </h3>
    <Button v-if="isFolded" class="read" size="sm" variant="ghost" @click="expand"> Read all </Button>

    <NoticeTargets
      v-if="card.kind === 'dismiss'"
      :is-open="isExpanded"
      :rows="card.rows"
      @more="stack.toggle(card.id)"
    />
    <NoticeStoppedRows
      v-if="card.kind === 'stopped' && isList"
      :is-mixed="card.isMixed"
      :is-open="isExpanded"
      :lines="card.lines"
      @more="stack.toggle(card.id)"
      @open="stack.openLine"
    />

    <NoticeMention v-if="card.kind === 'mention'" :card="card" />
    <NoticeChoices
      v-else
      :choices="choices"
      :hint="hint"
      :is-answering="isAnswering"
      :is-error="isMissed || (card.kind === 'dismiss' && !!card.detail.isFailed && !isAnswering)"
      :is-multi="card.kind === 'question' && !!card.question.multi"
      :is-warning="card.kind === 'permission' && !isAnswering && !askOf?.refusal && !!card.question.line"
      :label="card.text"
      :picked="picked"
      :status="status"
      @pick="pick"
      @send="send"
    />
    <ErrorLine v-if="failure" class="failed" :text="failure" />
  </article>
</template>

<style scoped>
.failed {
  @apply mt-2;
}

.card {
  @apply max-w-none;
}

.kicker {
  @apply flex items-center gap-2;
}

.who {
  @apply min-w-0 flex-1 truncate;
}

.at {
  @apply flex-none text-ink-tertiary tabular-nums;
}

.title {
  @apply m-0 mt-1.5 mb-2 px-2 ink-text-subheading text-pretty wrap-anywhere;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--lines);
}

.title[data-expandable="true"] {
  @apply cursor-pointer;
}

.title[data-open="true"] {
  @apply select-text;
  -webkit-line-clamp: unset;
}

.read {
  @apply mb-1 self-start;
}

/* A command keeps one raised block, its lines cut until it is read, then whole and scrolling, with the cut inside the padding. */
.command {
  @apply mx-2 mt-1.5 mb-2 rounded-md bg-surface px-2.5 py-2 ink-text-meta;
}

.command[data-expandable="true"] {
  @apply cursor-pointer;
}

.command[data-read="true"] {
  @apply max-h-60 overflow-auto select-text;
}

.command-text {
  @apply wrap-anywhere whitespace-pre-wrap;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--lines);
}

.command-text[data-read="true"] {
  @apply block overflow-visible;
  -webkit-line-clamp: unset;
}
</style>

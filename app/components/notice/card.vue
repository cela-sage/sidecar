<script lang="ts" setup>
import { ArrowUpRight, CloudOff, KeyRound, Power, X } from "@lucide/vue";
import { useResizeObserver } from "@vueuse/core";
import type { LoginMethod } from "~~/shared/types/account";
import { isApproving } from "~~/shared/types/blocked";
import type { ReactionItem } from "~/utils/channel-view";
import type { Choice, DismissCard, StackCard } from "~/utils/notice-cards";
import type { Slot } from "~/utils/notice-geometry";

const WAKE_MS = 400;
const WIDTH = 380;
const PEEK_W = 288;
const PEEK_GAP = 20;
const KEPT_SPAN = "3s";
const COUNT_SPAN = "5s";
const NO_TIP = "Stops it, and the agent hears no";
const APPROVE_TIP = "Retries it now, or when its turn ends, and auto mode checks it again";
const OTHER = "Other, type your own answer";
const OWN_WORDS = "Or answer in your own words…";
const SIGNING = "Finish in your browser. This goes when the login lands.";
const METHODS: Record<string, LoginMethod> = { "Claude account": "claudeai", Console: "console" };

const { card, isApart, isFront, seat } = defineProps<{
  card: StackCard;
  isApart: boolean;
  isFront: boolean;
  seat: Slot;
}>();
const stack = $noticeStack();
const tree = useOrgTree();
const logins = $logins();
const offline = $offline();

const root = useTemplateRef<HTMLElement>("root");
const text = useTemplateRef<HTMLElement>("text");
const where = useTemplateRef<HTMLElement>("where");
const field = useTemplateRef<HTMLElement>("field");
const picker = ref<HTMLElement>();
const isClipped = ref(false);
const isWhereClipped = ref(false);
const isSleeping = ref(true);
let wake: ReturnType<typeof setTimeout> | undefined;

const agentCard = computed(() => (card.speaker ? Org.cardOf(tree.value, card.speaker.key) : undefined));
const peek = useHoverCard({
  place: (box) => ({ left: box.left - PEEK_GAP - PEEK_W, top: box.top }),
  lights: () => card.speaker?.key,
});
const peekAt = peek.at;
const isConfirmation = computed(() => NoticeGeometry.isConfirmation(card.kind));
const isReplying = computed(() => stack.replying === card.id);
const report = computed(() => (card.kind === "mention" && card.raise.finished ? card.raise : undefined));
const offlineLine = computed(() => {
  const from = report.value?.from;
  if (!from) return undefined;
  const { going, kept, refused } = offline.states;
  if (going.includes(from)) return "Going offline";
  const first = refused[from]?.[0];
  if (first) return `${card.name} stays online, because ${first.what}. Nothing was stopped`;
  return kept[from];
});
const canTakeOffline = computed(
  () => card.kind === "mention" && !!report.value && card.speaker?.presence === "online" && !offlineLine.value,
);
const isGated = computed(() => card.kind === "permission" || card.kind === "blocked");
const isRead = computed(() => (card.kind === "permission" || card.kind === "blocked") && !!stack.read[card.ref]);
const hasReadAll = computed(() => isGated.value && isClipped.value && !isRead.value);
const hasOpenIcon = computed(() => {
  if (card.kind === "stopped") return card.lines.length === 1;
  return isConfirmation.value && card.kind !== "waits" && card.kind !== "login";
});
const isList = computed(() => card.kind === "stopped" && card.lines.length > 1);
const askOf = computed(() => (card.kind === "question" || card.kind === "permission" ? card.ask : undefined));
const isMissed = computed(() => !!askOf.value?.isMissed);
const lines = computed(() => (isGated.value || isMissed.value ? 3 : 4));
const isExpanded = computed(() => !!stack.expanded[card.id]);
const isExpandable = computed(() => !isGated.value && (isExpanded.value || isClipped.value));
const isOpen = computed(() => isExpanded.value || isReplying.value || isRead.value);

const swipe = useCardSwipe(root, {
  isOn: () => (isFront || isApart) && !isOpen.value,
  onDrag: () => stack.swiped(),
  onDismiss: () => stack.hide(card.id),
});
const isAnswering = computed(() => {
  if (card.kind === "escalation") return !!stack.deciding[card.id];
  if (card.kind === "dismiss") return !!stack.dismissing[card.id];
  if (card.kind === "stopped") return card.isSending;
  return (card.kind === "question" || card.kind === "permission") && card.ask.isAnswering;
});

const closeTip = computed(() => {
  if (card.kind === "mention") return "Dismiss · it stays in the bell until you answer";
  if (card.kind === "login") return "Hide · the conversations stay stopped until you sign in";
  if (card.kind === "blocked") return "Hide · it stays in Recently blocked";
  if (card.kind === "stopped") return "Hide · it still waits in the bell, and nothing is sent";
  if (card.kind === "dismiss") return "Hide · it still waits in the bell, and nothing is removed";
  return card.kind === "escalation"
    ? "Hide · it still waits in the bell"
    : "Hide · it still waits in the bell, and the agent stays stopped";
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

const own = computed<ReactionItem[]>(() =>
  card.kind === "mention" && card.emoji ? [{ emoji: card.emoji, count: 1, own: true, names: "You", gone: false }] : [],
);

const hasBar = computed(() => isFront && (stack.hasBar || (card.kind === "mention" && !!card.emoji)));
const isKept = computed(() => card.kind === "mention" && !!card.emoji);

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

const react = (emoji: string): void => {
  picker.value = undefined;
  if (card.kind === "mention") void stack.react(card, emoji);
};

const openPicker = (anchor: HTMLElement): void => {
  picker.value = picker.value === anchor ? undefined : anchor;
};

const measure = (): void => {
  if (!text.value) return;
  isClipped.value = text.value.scrollHeight > text.value.clientHeight + 1;
  if (!isExpanded.value) stack.measure(card.id, Math.max(text.value.scrollHeight - text.value.clientHeight, 0));
};

const expand = (): void => {
  if (swipe.isSwipe() || window.getSelection()?.toString()) return;
  if (card.kind === "permission" || card.kind === "blocked") {
    if (hasReadAll.value) stack.readAll(card);
    return;
  }
  if (isExpandable.value) stack.toggle(card.id);
};

const measureWhere = (): void => {
  isWhereClipped.value = !!where.value && where.value.scrollWidth > where.value.clientWidth + 1;
};

useResizeObserver(text, measure);
useResizeObserver(where, measureWhere);
watch(
  () => card.text,
  () => void nextTick(measure),
);
watch(
  () => card.where,
  () => void nextTick(measureWhere),
);
onMounted(() => {
  measure();
  measureWhere();
  if (report.value) void offline.sync(report.value.slug);
});

watch(isReplying, (on) => {
  if (on) void nextTick(() => field.value?.querySelector("input")?.focus());
});

watch(
  () => seat.top,
  () => {
    isSleeping.value = true;
    clearTimeout(wake);
    wake = setTimeout(() => (isSleeping.value = false), WAKE_MS);
  },
  { immediate: true },
);

onBeforeUnmount(() => clearTimeout(wake));
</script>

<template>
  <article
    ref="root"
    class="card"
    :aria-label="`${card.name}, ${card.where}: ${card.text}`"
    :data-apart="isApart"
    :data-card="card.id"
    :data-front="isFront"
    :data-held="swipe.isHeld.value"
    :data-kind="card.kind"
    :data-leaving="swipe.isLeaving.value"
    :data-open="isOpen"
    :data-sticky="stack.sticky"
    data-region="notice-card"
    role="alert"
    :style="{
      '--content': isFront || isApart ? 1 : 0,
      '--fade': swipe.isLeaving.value ? 0 : NoticeGeometry.fadeOf(swipe.offset.value, WIDTH),
      '--height': `${seat.height}px`,
      '--scale': seat.scale,
      '--x': `${swipe.offset.value}px`,
      '--y': `${seat.top}px`,
      '--z': seat.z,
    }"
    @mouseenter="agentCard && peek.enter($event)"
    @mouseleave="agentCard && peek.leave()"
  >
    <div class="inner">
      <div class="top">
        <ChannelFace v-if="card.speaker" is-bare look="plain" :size="40" :speaker="card.speaker" />
        <span v-else class="tile" aria-hidden="true"
          ><UiIcon :icon="card.kind === 'stopped' ? CloudOff : KeyRound" size="lg"
        /></span>
        <div class="words">
          <div class="who" :data-icons="hasOpenIcon">
            <template v-if="card.speaker">
              <span v-if="card.kind === 'mention'" class="boss">{{ report ? "Finished" : "@boss" }}</span>
              <span v-else-if="card.kind !== 'login'" class="tag">{{ card.tag }}</span>
            </template>
            <template v-else>
              <span class="name">{{ card.name }}</span>
              <span
                ref="where"
                class="where"
                :data-clipped="isWhereClipped"
                :data-tip="isWhereClipped ? card.where : undefined"
                >{{ card.where }}</span
              >
            </template>
            <time class="at" :datetime="card.at">{{ clockOf(card.at) }}</time>
          </div>
          <p
            ref="text"
            class="text"
            :data-clipped="isClipped && !isExpanded"
            :data-expandable="isExpandable || hasReadAll"
            :data-mono="isGated"
            :data-open="isExpanded"
            :style="{ '--lines': lines }"
            @click="expand"
          >
            <template v-if="!card.speaker">
              <span v-if="card.kind !== 'mention' && card.kind !== 'login'" class="tag">{{ card.tag }}</span>
            </template>
            <template v-if="!isRead">{{ card.text }}</template>
          </p>
          <button
            v-if="(card.kind === 'permission' || card.kind === 'blocked') && hasReadAll"
            class="read plain-button focusable"
            data-tip="Read all of it"
            type="button"
            @click="stack.readAll(card)"
          >
            Read all
          </button>
        </div>
      </div>

      <div v-if="isRead" class="full" role="group" aria-label="All of what it approves" tabindex="0">
        {{ card.text }}
      </div>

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

      <template v-if="card.kind === 'mention'">
        <div v-if="isReplying" class="reply" data-region="notice-reply">
          <div ref="field" class="field">
            <NoticeChips v-if="stack.files.length" :files="stack.files" @remove="stack.removeFile" />
            <UiTextInput
              v-model="stack.draft"
              :aria-label="`Reply to ${card.name}`"
              :disabled="stack.isSending"
              placeholder="Reply…"
              variant="bare"
              @keydown.enter.prevent="stack.send()"
              @keydown.esc.prevent.stop="stack.closeReply()"
              @paste="stack.paste"
            />
            <UiButton
              data-tip="Send · {enter}"
              :disabled="(!stack.draft.trim() && !stack.files.length) || stack.isSending || stack.isPending"
              size="xs"
              @click="stack.send()"
              >Send</UiButton
            >
          </div>
          <span class="goes">Goes to its thread in the channel.</span>
        </div>
        <div v-else-if="isKept" class="kept">
          <ChannelReactions :reactions="own" @toggle="stack.unreact(card)" />
        </div>
        <div v-else-if="offlineLine" class="acts" data-going="true">
          <p class="goes">{{ offlineLine }}</p>
          <UiButton
            :data-tip="`Opens the channel on ${card.name}'s thread`"
            size="sm"
            variant="outline"
            @click="stack.open(card)"
            >Open</UiButton
          >
        </div>
        <div v-else class="acts" :data-three="canTakeOffline">
          <UiButton
            :data-tip="`Opens the channel on ${card.name}'s thread`"
            size="sm"
            variant="outline"
            @click="stack.open(card)"
            >Open</UiButton
          >
          <UiButton
            :data-tip="`Reply here, in ${card.name}'s thread`"
            size="sm"
            variant="outline"
            @click="stack.reply(card)"
            >Reply</UiButton
          >
          <UiButton
            v-if="canTakeOffline && report"
            class="offline"
            data-tip="Takes it offline once nothing is open on it. It hears your confirmation as its last turn"
            size="sm"
            variant="outline"
            @click="offline.press(report.slug, report.from)"
          >
            <UiIcon :icon="Power" size="xs" />Take offline
          </UiButton>
        </div>
      </template>
      <NoticeChoices
        v-else
        :choices="choices"
        :hint="hint"
        :is-answering="isAnswering"
        :is-error="isMissed || (card.kind === 'dismiss' && !!card.detail.isFailed && !isAnswering)"
        :is-multi="card.kind === 'question' && !!card.question.multi"
        :is-sleeping="isSleeping"
        :is-warning="card.kind === 'permission' && !isAnswering && !askOf?.refusal && !!card.question.line"
        :label="card.text"
        :picked="picked"
        :status="status"
        @pick="pick"
        @send="send"
      />
    </div>

    <button
      class="corner plain-button focusable"
      aria-label="Dismiss"
      :data-tip="closeTip"
      data-corner="close"
      type="button"
      @click="stack.hide(card.id)"
    >
      <UiIcon :icon="X" size="sm" />
    </button>
    <button
      v-if="hasOpenIcon"
      class="corner plain-button focusable"
      aria-label="Open"
      :data-tip="`Opens ${card.name}'s conversation`"
      data-corner="open"
      type="button"
      @click="stack.open(card)"
    >
      <UiIcon :icon="ArrowUpRight" size="sm" />
    </button>

    <div v-if="hasBar" class="clip">
      <span
        :key="isKept ? `kept:${card.id}` : stack.run"
        class="drain"
        :aria-label="isKept || stack.isCounting ? 'Time left' : 'Stopped'"
        :data-running="isKept || stack.isCounting"
        role="progressbar"
        :style="{ '--span': isKept ? KEPT_SPAN : COUNT_SPAN }"
      />
    </div>

    <ChannelPostBar
      v-if="card.kind === 'mention' && !card.emoji && stack.sight === 'out'"
      :can-reply="false"
      :has-more="false"
      :is-more-open="false"
      :is-picking="!!picker"
      :reactions="[]"
      @add="openPicker"
      @quick="react"
    />
    <LazyChannelEmojiPicker v-if="picker" :anchor="picker" @close="picker = undefined" @pick="react" />
    <OrgFloat v-if="agentCard && card.speaker?.face" :at="peekAt" @hold="peek.hold" @leave="peek.leave">
      <OrgAgentCard :card="agentCard" :icon="card.speaker.face.icon" @open="stack.openLine(card.speaker?.key ?? '')" />
    </OrgFloat>
  </article>
</template>

<style scoped>
.card {
  @apply pointer-events-auto absolute top-0 left-0 box-border w-95 cursor-default rounded-xl border border-line bg-surface shadow-float;
  height: var(--height);
  z-index: var(--z);
  opacity: var(--fade, 1);
  touch-action: pan-y;
  transform: translate(var(--x, 0), var(--y)) scale(var(--scale));
  transform-origin: 50% 100%;
  transition:
    transform var(--duration-base) var(--ease-in-out),
    opacity var(--duration-quick) ease-out,
    height var(--duration-base) var(--ease-in-out);
}

.card[data-held="true"] {
  transition: height var(--duration-base) var(--ease-in-out);
}

.card[data-leaving="true"] {
  transition:
    transform var(--duration-quick) ease-out,
    opacity var(--duration-quick) ease-out,
    height var(--duration-base) var(--ease-in-out);
}

.card[data-open="false"] .top {
  @apply select-none;
}

.card:hover,
.card:focus-within {
  z-index: 40;
}

.card[data-front="true"],
.card[data-apart="true"] {
  @apply shadow-float;
}

.inner {
  @apply box-border flex h-full flex-col justify-between gap-3 p-3;
  opacity: var(--content);
  transition: opacity var(--duration-quick) ease-out;
}

.top {
  @apply flex min-h-0 gap-2.75;
}

.tile {
  @apply inline-flex size-10 flex-none items-center justify-center rounded-xl bg-surface-raised text-ink-secondary;
}

.words {
  @apply flex min-h-0 min-w-0 flex-1 flex-col gap-0.5;
}

.who {
  @apply flex items-baseline gap-1.75 pr-6;
}

.who[data-icons="true"] {
  @apply pr-13;
}

.name {
  @apply flex-none ink-text-caption font-medium;
}

.where {
  @apply min-w-0 flex-1 overflow-hidden ink-text-caption whitespace-nowrap text-ink-secondary;
}

.where[data-clipped="true"] {
  mask-image: linear-gradient(to right, black calc(100% - 24px), transparent);
}

.at {
  @apply ml-auto flex-none ink-text-meta text-ink-secondary;
}

.text {
  @apply m-0 ink-text-caption font-medium text-pretty wrap-anywhere text-ink;
  line-height: 19px;
  max-height: calc(var(--lines) * 19px);
  overflow: hidden;
}

.text[data-clipped="true"] {
  mask-image: linear-gradient(to bottom, black calc(100% - 19px), transparent);
}

.text[data-expandable="true"] {
  @apply cursor-pointer;
}

.text[data-open="true"] {
  @apply min-h-0 overflow-y-auto select-text;
  max-height: none;
  scrollbar-width: thin;
}

.text[data-mono="true"] {
  @apply ink-text-meta;
  line-height: 19px;
}

.boss {
  @apply mr-1 rounded-sm bg-surface-raised px-0.75 font-medium text-danger;
}

.tag {
  @apply mr-1.5 rounded-sm bg-surface-raised px-1.25 ink-text-meta font-medium text-ink-secondary;
}

.read {
  @apply self-start border-0 bg-transparent p-0 ink-text-caption font-medium text-ink hover:text-ink;
}

.full {
  @apply min-h-0 flex-1 overflow-auto rounded-lg bg-surface-raised px-2.5 py-2 ink-text-meta wrap-anywhere whitespace-pre-wrap;
}

.acts {
  @apply grid flex-none grid-cols-2 gap-2;
}

.acts[data-three="true"] .offline {
  grid-column: span 2;
}

.acts[data-going="true"] .goes {
  @apply m-0 flex items-center;
}

.reply {
  @apply flex flex-none flex-col gap-1.5;
}

.field {
  @apply flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface pr-1 pl-3 ring-3 ring-line-strong/18;
}

.field > :first-child {
  @apply min-w-0 flex-1;
}

.field > .chips {
  @apply flex-none;
}

.field > .chips + * {
  @apply min-w-0 flex-1;
}

.goes {
  @apply ink-text-caption text-ink-secondary;
}

.kept {
  @apply flex h-7.5 flex-none items-center;
}

.corner {
  @apply absolute top-2 inline-flex size-6 items-center justify-center rounded-lg border-0 bg-surface p-0 text-ink-secondary hover:bg-surface-raised hover:text-ink;
}

.corner[data-corner="close"] {
  @apply right-2;
}

.corner[data-corner="open"] {
  @apply right-9;
}

.clip {
  @apply pointer-events-none absolute inset-0 overflow-hidden;
  border-radius: inherit;
}

.drain {
  @apply absolute inset-x-0 bottom-0 h-0.5 origin-left bg-invert;
  animation: drain var(--span) linear forwards;
}

.drain[data-running="false"] {
  @apply bg-line-strong;
  animation-play-state: paused;
}

.card :deep([role="toolbar"]) {
  @apply right-10;
}

.card:hover :deep([role="toolbar"]),
.card:has(:focus-visible) :deep([role="toolbar"]) {
  @apply opacity-100;
  pointer-events: auto;
}

.notice-enter-active {
  transition:
    opacity var(--duration-base) ease-out,
    transform var(--duration-base) var(--ease-in-out);
}

.notice-leave-active {
  @apply pointer-events-none;
  transition:
    opacity var(--duration-quick) ease-out,
    transform var(--duration-quick) ease-out;
}

.notice-enter-from {
  @apply opacity-0;
  transform: translateY(calc(var(--y) - 8px)) scale(var(--scale));
}

.notice-leave-to {
  @apply opacity-0;
  transform: translateY(var(--y)) scale(0.96);
}

@keyframes drain {
  to {
    transform: scaleX(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .card,
  .notice-enter-active,
  .notice-leave-active {
    transition-property: opacity;
  }

  .notice-enter-from,
  .notice-leave-to {
    transform: translateY(var(--y)) scale(var(--scale));
  }
}
</style>

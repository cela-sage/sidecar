<script lang="ts" setup>
import { AgentAvatar, Icon, Message, StatusLine, Tooltip, type Agent } from "@cela/design";
import { useElementVisibility, useNow, useResizeObserver, useScroll, useTimeoutFn } from "@vueuse/core";
import type { PromptSent } from "~/stores/prompt";
import type { ConversationTurn } from "~/utils/conversation-turn";
import { MASCOT_STATE } from "~/components/claude/mascot.vue";

const SHELL_PANE_INSET = 30;
const NOT_SWITCHED_MS = 6000;
const ARRIVING_MS = 1000;

const sc = useSidecar();
const shell = $shell();
const chatDetail = useChatDetail();
const prompt = $prompt();
const usage = $usage();
const questions = $questions();
const busy = $busy();
const presence = $presence();
const tree = useOrgTree();
const live = useConversation(() => sc.sessionKey.value);
const turnNow = $turn();
const now = useNow({ interval: 1000 });
const chrome = useChrome();
const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
// The line goes to the agent, so its answer is "your" and the user's own message is "my".
const saidAt = (said: "answer" | "message", at: number): string => {
  const whose = { answer: "your answer", message: "my message" } as const;
  return `${whose[said]} at ${clock.format(at)}`;
};

const key = computed(() => sc.sessionKey.value ?? "");
// The turn bus knows a turn is open before its first block lands, which is when Stop matters most.
const isBusy = computed(() => !presence.isOffline && !!busy.keys[key.value]?.doing);
const isCompacting = computed(() => isBusy.value && !!busy.keys[key.value]?.compacting);
const isReading = computed(() => !isBusy.value && prompt.isReading);
const working = computed(() => {
  if (isReading.value) return "Reading your message";
  return isCompacting.value ? "Compacting" : (isDetailed.value && live.step.value) || live.phase.value;
});
const startedAt = computed(
  () =>
    turnNow.live?.startedAt ??
    live.stream.value.findLast((one) => one.role === "user" && !one.queued && !one.joined)?.at,
);
const workingMeta = computed(() =>
  startedAt.value && !isCompacting.value && (!!turnNow.team || !TurnBoard.isLive(turnNow.board))
    ? TurnFigures.liveLine(turnNow.now - startedAt.value, turnNow.live)
    : undefined,
);
const session = computed(() => sc.sessions.value.find((one) => one.key === key.value));
const orgRow = computed(() => Org.placeOf(tree.value, key.value)?.row);
const name = computed(() => orgRow.value?.name ?? (session.value ? nameOf(session.value) : ""));
const face = computed(() => orgRow.value?.agent ?? session.value?.agent);
const role = computed(() => session.value?.seat?.role);
const agentAs = (state: Agent.State): Agent | undefined =>
  face.value ? faceOf({ name: face.value.name, role: role.value, state }) : undefined;
const liveState = computed((): Agent.State =>
  isCompacting.value || isReading.value ? "thinking" : MASCOT_STATE[live.mascot.value],
);
// A pick stands in until a turn lands after it, which names the model and the level the session really runs, switched, refused or lowered.
const hasLandedSince = (at: number): boolean => (live.stream.value.findLast((turn) => turn.model)?.at ?? 0) > at;
const model = computed(() => {
  const pick = prompt.chosen[key.value];
  return prompt.holding[key.value] ?? (!pick || hasLandedSince(pick.at) ? live.model.value : pick.model);
});
const effort = computed(() => {
  const pick = prompt.leveled[key.value];
  return !pick || hasLandedSince(pick.at) ? live.effort.value : pick.level;
});
const isPicked = computed(
  () =>
    !!prompt.holding[key.value] ||
    [prompt.chosen[key.value], prompt.leveled[key.value]].some((pick) => !!pick && !hasLandedSince(pick.at)),
);
const hasSwitchedSince = (at: number): boolean =>
  hasLandedSince(at) ||
  live.stream.value.some((turn) => turn.kind === "printed" && turn.at > at && turn.text.startsWith("Set model to"));
const isWaiting = computed(() => {
  const pick = prompt.chosen[key.value];
  return !!pick && !hasSwitchedSince(pick.at) && now.value.getTime() - pick.at > NOT_SWITCHED_MS;
});
// A Stop drops what Claude Code had queued, a pick included, so a pick that is still missing once the conversation is idle goes once more.
const isStranded = computed(() => isWaiting.value && !isBusy.value && !prompt.chosen[key.value]?.isResent);
watch(isStranded, (stranded) => {
  if (stranded) void prompt.resend(key.value);
});

const mode = computed(() => {
  const move = prompt.moved[key.value];
  if (!move) return live.mode.value;
  const newest = live.stream.value.findLast((turn) => turn.mode);
  return newest && newest.at > move.at ? live.mode.value : move.mode;
});

const isDetailed = computed(() => chatDetail.detail.value !== "answers");
const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sc.sessions.value));

const blocks = computed(() => {
  const all = ConversationBlocks.of({
    key: key.value,
    stream: live.stream.value,
    detail: chatDetail.detail.value,
    open: questions.open,
    runs: shell.of(key.value),
    inBlocks: shell.inBlocks,
    worked: turnNow.shownWorked,
    hasOlder: live.hasOlder.value,
  });
  return chatDetail.detail.value === "default" ? ConversationBlocks.fold({ blocks: all, isLive: isBusy.value }) : all;
});
provide(
  ProseKeys.shellEnds,
  computed(() => ConversationBlocks.endsOf(blocks.value)),
);

const scroller = useTemplateRef<HTMLElement>("scroller");
const column = useTemplateRef<HTMLElement>("column");
const top = useTemplateRef<HTMLElement>("top");
const scrolled = useScroll(scroller);
const NEAR_TOP_PX = 800;
const isNearTop = useElementVisibility(top, { scrollTarget: scroller, rootMargin: `${NEAR_TOP_PX}px 0px 0px 0px` });
let isFilling = false;

// The visibility flag lags a page behind, so each page waits for layout and measures again before asking for the next.
const fillTop = async (): Promise<void> => {
  if (isFilling) return;
  isFilling = true;
  const stillNear = (): boolean => {
    const view = scroller.value?.getBoundingClientRect();
    const mark = top.value?.getBoundingClientRect();
    return !!view && !!mark && mark.bottom > view.top - NEAR_TOP_PX;
  };
  while (live.hasOlder.value && stillNear() && (await live.older())) await new Promise(requestAnimationFrame);
  isFilling = false;
};

watch(isNearTop, (near) => {
  if (near) void fillTop();
});
usePassageMarks(column);

watch(
  key,
  (now) => {
    if (now) void shell.load(now);
  },
  { immediate: true },
);

// The list grows upward in a reversed scroller, so its end is at 0.
watch(
  () => shell.jumps,
  () => scroller.value?.scrollTo({ top: 0 }),
);

useResizeObserver(column, ([entry]) => {
  if (entry) shell.width = entry.contentRect.width - SHELL_PANE_INSET;
  scrolled.measure();
});

const seen = new Set<string>();
let isPrimed = false;
const arriving = shallowRef(new Set<string>());
const textKey = ({ at, text }: ConversationTurn): string => `${at}:${text}`;
const arrived = useTimeoutFn(() => (arriving.value = new Set()), ARRIVING_MS, { immediate: false });

watch(key, () => {
  seen.clear();
  isPrimed = false;
  arriving.value = new Set();
});

// History lands in one snapshot and stays still, and a settled answer replaces its narration's row, so text is known by its words.
watch(blocks, (now) => {
  const fresh = now.flatMap((block) => (block.kind === "said" && !seen.has(textKey(block.turn)) ? [block.turn] : []));
  for (const turn of fresh) seen.add(textKey(turn));
  const isAtEnd = Math.abs(scroller.value?.scrollTop ?? 0) < 1;
  if (isPrimed && fresh.length && isAtEnd) {
    arriving.value = new Set(fresh.map(textKey));
    arrived.start();
  }
  isPrimed ||= live.stream.value.length > 0;
});

const saidBefore = (place: number): string | undefined => {
  const before = blocks.value[place - 1];
  return before?.kind === "said" ? before.turn.text : undefined;
};

const isAsking = computed(() => blocks.value.some((block) => block.kind === "asking"));
const youIds = computed(() =>
  blocks.value.flatMap((block) => (block.kind === "you" && block.turn.id ? [block.turn.id] : [])),
);

// A message queued behind a running turn reaches the stream only once delivered, so the sent copy stands in until then.
const landedOf = (one: PromptSent): boolean =>
  live.stream.value.some(
    (turn) =>
      (turn.role === "user" || turn.kind === "command") &&
      turn.at >= one.at - 5000 &&
      turn.text.trim() === one.text.trim(),
  );
const pending = computed(() => prompt.sent.filter((one) => one.key === key.value && !landedOf(one)));

watch([() => live.stream.value.length, () => prompt.sent.length], () => {
  for (const one of prompt.sent) if (one.key === key.value && landedOf(one)) prompt.landed(one);
});
</script>

<template>
  <section class="conversation ink-scroll-edge" data-region="conversation" :data-edge="!scrolled.arrivedState.top">
    <div ref="scroller" class="scroll">
      <div ref="column" class="column">
        <div ref="top">
          <p v-if="blocks.length && live.isReplayed.value && !live.hasOlder.value" class="start">
            The conversation starts here.
          </p>
        </div>
        <p v-if="!blocks.length && !pending.length" class="empty">Nothing has been said in this conversation yet.</p>
        <template v-for="(block, place) in blocks" :key="block.key">
          <div v-if="block.kind === 'you'" class="you">
            <ConversationPicked v-for="(element, at) in block.turn.picked" :key="at" :element="element" />
            <ConversationSent
              data-cmt="message"
              data-cmt-blocks
              :data-cmt-label="saidAt('message', block.turn.at)"
              :data-cmt-tell="`About ${saidAt('message', block.turn.at)}:`"
              :images="block.images"
              :text="block.text"
            />
            <div class="foot">
              <ConversationRewind :ids="youIds" :images="block.images" :text="block.text" :turn="block.turn" />
              <ConversationCopy class="copy" :text="block.text" />
              <span v-if="block.turn.via === 'terminal'" class="typed">
                <Icon name="terminal" :size="12" />typed in your terminal · {{ TurnFigures.sentAt(block.turn.at) }}
              </span>
              <span v-else class="typed">{{ TurnFigures.sentAt(block.turn.at) }}</span>
            </div>
          </div>
          <div v-else-if="block.kind === 'channel'" class="you" data-from="channel">
            <ConversationMention
              :by="block.by"
              :cast="cast"
              :conversation="key"
              :hints="block.hints"
              :words="block.words"
            />
            <span class="typed">{{ TurnFigures.sentAt(block.at) }}</span>
          </div>
          <div v-else-if="block.kind === 'pictures'" class="you">
            <ProseMediaSet
              v-if="block.paths.length"
              class="pictures"
              :conversation="key"
              :paths="block.paths.join('\n')"
            />
            <ProsePage v-for="path in block.pages" :key="path" class="pictures" :conversation="key" :path="path" />
          </div>
          <div v-else-if="block.kind === 'ran'" class="ran">
            <p v-if="block.line" class="line">
              <span class="arrow" aria-hidden="true">❯</span><span class="words">{{ block.line }}</span>
            </p>
            <ConversationPrinted v-for="(text, at) in block.printed" :key="at" :conversation="key" :text="text" />
          </div>
          <ConversationReport
            v-else-if="block.kind === 'note' && block.turn.out"
            :label="block.turn.text"
            :report="block.turn.out"
          />
          <Message v-else-if="block.kind === 'note'" from="event">{{ block.turn.text }}</Message>
          <ConversationSummary
            v-else-if="block.kind === 'summary'"
            :at="block.turn.at"
            :conversation="key"
            :label="Usage.compacted({ compaction: block.turn, time: clock, measured: usage.front?.compactions })"
          />
          <ConversationStopped
            v-else-if="block.kind === 'fault'"
            :conversation="key"
            :is-last="block === blocks.at(-1)"
            :turn="block.turn"
          />
          <div
            v-else-if="block.kind === 'said'"
            class="answer"
            data-cmt="answer"
            data-cmt-blocks
            :data-armed="chrome.comment.armed.value"
            :data-cmt-label="saidAt('answer', block.turn.at)"
            :data-cmt-tell="`About ${saidAt('answer', block.turn.at)}:`"
          >
            <span v-if="face" class="face">
              <AgentAvatar
                v-if="blocks[place - 1]?.kind !== 'said'"
                :animated="false"
                :size="24"
                v-bind="faceOf({ name: face.name, role })"
              />
            </span>
            <div class="said-main">
              <div v-if="face && blocks[place - 1]?.kind !== 'said'" class="said-head">
                <span class="said-name">{{ face.name }}</span>
                <span class="said-time">{{ clock.format(block.turn.at) }}</span>
              </div>
              <Prose
                can-run
                class="said"
                :conversation="key"
                :data-arrives="arriving.has(textKey(block.turn))"
                :turn="block.turn.id"
                :value="block.turn.text"
              />
            </div>
          </div>
          <ConversationGroup
            v-else-if="block.kind === 'group'"
            :conversation="key"
            :is-live="isBusy && block === blocks.at(-1)"
            :results="live.results.value"
            :turns="block.turns"
          />
          <ConversationTurnWorked
            v-else-if="block.kind === 'worked'"
            :text="saidBefore(place)"
            :worked="block.worked"
          />
          <ConversationShell v-else-if="block.kind === 'shell'" :run="block.run" :shown="block.shown" />
          <QuestionAsk v-else-if="block.kind === 'asking'" :ask="block.ask" />
          <ConversationTools
            v-else-if="block.kind === 'tools'"
            :is-busy="isBusy"
            :results="live.results.value"
            :turns="block.turns"
          />
        </template>
        <template v-for="one in pending" :key="one.at">
          <div v-if="SlashCommand.parse(one.text)" class="ran" data-pending="true">
            <p class="line">
              <span class="arrow" aria-hidden="true">❯</span><span class="words">{{ one.text }}</span>
            </p>
            <span class="queued">{{ isBusy ? "queued behind the turn in flight" : "sending" }}</span>
          </div>
          <div v-else class="you" :data-queued="one.isQueued">
            <ConversationSent class="sent" :text="one.text" />
            <span class="typed">{{
              one.isQueued ? "queued behind the turn in flight" : TurnFigures.sentAt(one.at)
            }}</span>
          </div>
        </template>
        <StatusLine v-if="prompt.isWaking || presence.isResuming" :agent="agentAs('thinking')" time="now">
          Waking {{ name }}
        </StatusLine>
        <Tooltip
          v-if="(isBusy ? live.isReplayed.value : isReading) && !isAsking"
          :label="turnNow.live ? TurnFigures.liveTip(turnNow.live) : ''"
          :open="turnNow.live && workingMeta ? undefined : false"
        >
          <StatusLine :agent="agentAs(liveState)" :time="workingMeta ?? 'now'">{{ working }}</StatusLine>
        </Tooltip>
      </div>
    </div>
    <ConversationPrompt
      v-if="key"
      :effort="effort"
      :has-history="!!blocks.length"
      :is-busy="isBusy"
      :is-held="!!prompt.holding[key]"
      :is-picked="isPicked"
      :is-resent="!!prompt.chosen[key]?.isResent"
      :is-waiting="isWaiting"
      :mode="mode"
      :model="model"
      :name="name"
      :phase="live.phase.value"
      :started-at="startedAt"
    />
  </section>
</template>

<style scoped>
.conversation {
  @apply flex h-full min-h-0 flex-col;
}

/* Reversed, so the browser keeps the newest turn in view as the stream grows and leaves a reader scrolled up alone. */
.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-x-clip overflow-y-auto;
}

.column {
  @apply mx-auto box-border flex w-full max-w-180 min-w-0 flex-col gap-3.5 px-6 pt-4.5 pb-2;
}

.start {
  @apply state-line m-0 text-center;
}

.empty {
  @apply m-0 py-6 ink-text-small text-ink-secondary;
}

.you {
  @apply flex flex-col items-end gap-1.25;
}

.pictures {
  @apply w-full;
}

.you[data-queued="true"] .sent {
  @apply opacity-60;
}

.foot {
  @apply flex items-center gap-1;
}

.answer {
  @apply relative flex gap-3;
}

.face {
  @apply w-6 flex-none pt-px;
}

.said-main {
  @apply min-w-0 flex-1;
}

.said-head {
  @apply flex items-baseline gap-2;
}

.said-name {
  @apply font-medium;
}

.said-time {
  @apply flex-none ink-text-caption text-ink-tertiary tabular-nums;
}

/* A frame swallows the pointer, so while armed it lets it through and its visual is picked whole. */
.answer[data-armed="true"] :deep(iframe) {
  @apply pointer-events-none;
}

.copy {
  @apply opacity-0 transition-opacity duration-quick ease-out;
}

.you:hover .copy,
.foot:has(:focus-visible) .copy,
.answer:hover + .worked :deep(.copy) {
  @apply opacity-100;
}

.typed {
  @apply inline-flex items-center gap-1.25 pr-1 ink-text-meta text-ink-secondary;
}

.ran {
  @apply flex flex-col gap-1 ink-text-meta;
}

.ran[data-pending="true"] {
  @apply opacity-60;
}

.line {
  @apply m-0 flex gap-2 text-ink;
}

.arrow {
  @apply flex-none text-ink-tertiary;
}

.words {
  @apply min-w-0 wrap-anywhere;
}

.queued {
  @apply ml-4 text-ink-secondary;
}

/* Ink sets no type style at the board's reading size, so the conversation states it. */
.answer .said {
  @apply mt-0.5 text-[15px] leading-[22px];
}

.said[data-arrives="true"] :deep(:is(.raw, .comark-content > *)) {
  animation: arrive var(--duration-quick) var(--ease-out) both;
}

.said[data-arrives="true"] :deep(.comark-content > :nth-child(2)) {
  animation-delay: var(--duration-instant);
}

.said[data-arrives="true"] :deep(.comark-content > :nth-child(n + 3)) {
  animation-delay: calc(var(--duration-instant) * 2);
}

@keyframes arrive {
  from {
    opacity: 0;
    transform: translateY(--spacing(1.5));
  }
}

@media (prefers-reduced-motion: reduce) {
  .said[data-arrives="true"] :deep(:is(.raw, .comark-content > *)) {
    animation: none;
  }
}
</style>

<script lang="ts" setup>
import { Agent } from "@cela/design";
import { useResizeObserver } from "@vueuse/core";
import type { PromptSent } from "~/stores/composer/prompt";
import { MASCOT_STATE } from "~/utils/conversation/turn/phase";
import { Plain } from "~~/shared/utils/plain";

const SHELL_PANE_INSET = 30;

const sc = useSidecar();
const shell = $shell();
const chatDetail = useChatDetail();
const prompt = $prompt();
const questions = $questions();
const busy = $busy();
const presence = $presence();
const tree = useOrgTree();
const live = useConversation(() => sc.sessionKey.value);
const turnNow = $turn();

const key = computed(() => sc.sessionKey.value ?? "");
// The turn bus knows a turn is open before its first block lands, which is when Stop matters most.
const isBusy = computed(() => !presence.isOffline && !!busy.keys[key.value]?.doing);
const isCompacting = computed(() => isBusy.value && !!busy.keys[key.value]?.compacting);
const isReading = computed(() => !isBusy.value && prompt.isReading);
const startedAt = computed(
  () =>
    turnNow.live?.startedAt ??
    live.stream.value.findLast((one) => one.role === "user" && !one.queued && !one.joined)?.at,
);
const session = computed(() => sc.sessions.value.find((one) => one.key === key.value));
const orgRow = computed(() => Org.placeOf(tree.value, key.value)?.row);
const face = computed(() => orgRow.value?.agent ?? session.value?.agent);
const role = computed(() => session.value?.seat?.role);
const name = computed(() => {
  if (role.value === "EA") return ROLE_NAME.EA;
  return face.value?.name ?? orgRow.value?.name ?? (session.value ? nameOf(session.value) : "");
});
const who = computed(() => face.value && Agent.hue(faceColorOf({ name: face.value.name, role: role.value })));
const rested = computed(() => face.value && faceOf({ name: face.value.name, role: role.value }));
const isWaking = computed(() => prompt.isWaking || presence.isResuming);
const agent = computed((): Agent | undefined => {
  const isThinking = isWaking.value || isCompacting.value || isReading.value;
  const state = isThinking ? "thinking" : MASCOT_STATE[live.mascot.value];
  return face.value ? faceOf({ name: face.value.name, role: role.value, state }) : undefined;
});
const { effort, isPicked, isWaiting, mode, model } = useModelPick({ isBusy, key, live });

const isDetailed = computed(() => chatDetail.detail.value === "verbose");
const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sc.sessions.value));

const folded = computed(() => {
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
  if (chatDetail.detail.value !== "default") return { blocks: ConversationBlocks.join(all), doing: [] };
  const { blocks, doing } = ConversationBlocks.fold({ blocks: all, isLive: isBusy.value });
  return { blocks: ConversationBlocks.join(blocks), doing };
});
const blocks = computed(() => folded.value.blocks);
const times = computed(() => ConversationBlocks.timesOf(blocks.value));
const timeOf = (block: ConversationBlock): string => {
  const at = times.value.get(block.key);
  return at ? When.stamp(at) : "";
};
// Messages one after another by the same hand read as one stack.
const follows = (place: number): boolean => {
  const block = blocks.value[place];
  return !!block && blocks.value[place - 1]?.kind === block.kind && !times.value.has(block.key);
};
const line = computed(() => {
  if (isWaking.value) return "Waking up";
  if (isReading.value) return "Reading your message";
  if (isCompacting.value) return "Making room to remember";
  if (isDetailed.value && live.step.value) return live.step.value;
  const step = turnNow.board.find((one) => one.status === "in_progress")?.doing;
  if (step) return step;
  const said = folded.value.doing.findLast((turn) => turn.kind === "narration");
  return (said && Plain.of(said.text).split("\n")[0]) || live.phase.value;
});
const lineTip = computed(() => {
  const isTimed = !!startedAt.value && !isCompacting.value && isBusy.value;
  const time = isTimed ? When.elapsed(turnNow.now - (startedAt.value ?? 0)) : "";
  return [time, turnNow.live && TurnFigures.liveTip(turnNow.live)].filter(Boolean).join(" · ");
});
provide(
  ProseKeys.shellEnds,
  computed(() => ConversationBlocks.endsOf(blocks.value)),
);

const scroller = useTemplateRef<HTMLElement>("scroller");
const column = useTemplateRef<HTMLElement>("column");
const top = useTemplateRef<HTMLElement>("top");
useOlderPages({ live, scroller, top });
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
});

const { isArriving } = useArrivals({
  blocks,
  isAtEnd: () => Math.abs(scroller.value?.scrollTop ?? 0) < 1,
  isLoaded: () => live.stream.value.length > 0,
  key,
});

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
  <section class="conversation" data-region="conversation" :style="{ '--who': who }">
    <div ref="scroller" class="scroll">
      <div ref="column" class="column">
        <div ref="top" />
        <p v-if="!blocks.length && !pending.length && live.isReplayed.value" class="empty">Say hi to {{ name }}</p>
        <template v-for="(block, place) in blocks" :key="block.key">
          <time v-if="timeOf(block)" class="stamp">{{ timeOf(block) }}</time>
          <ConversationBlock
            :block="block"
            :cast="cast"
            :conversation="key"
            :data-follows="follows(place)"
            :has-above="follows(place)"
            :has-below="follows(place + 1)"
            :ids="youIds"
            :is-arriving="(block.kind === 'said' || block.kind === 'you') && isArriving(block.turn)"
            :is-busy="isBusy"
            :is-last="place === blocks.length - 1"
            :results="live.results.value"
          />
        </template>
        <ConversationYouPending :sent="pending" />
        <ConversationNow
          v-if="isWaking || ((isBusy ? live.isReplayed.value : isReading) && !isAsking)"
          :agent="agent"
          :conversation="key"
          :line="line"
          :results="live.results.value"
          :tip="lineTip"
          :turns="folded.doing"
        />
      </div>
    </div>
    <ConversationPrompt
      v-if="key"
      :agent="rested"
      :effort="effort"
      :has-history="!!blocks.length"
      :is-busy="isBusy"
      :is-held="!!prompt.holding[key]"
      :is-picked="isPicked"
      :is-waiting="isWaiting"
      :mode="mode"
      :model="model"
      :name="name"
    />
  </section>
</template>

<style scoped>
.conversation {
  @apply @container/conversation flex h-full min-h-0 flex-col;
}

/* Reversed, so the browser keeps the newest turn in view as the stream grows and leaves a reader scrolled up alone. */
.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-x-clip overflow-y-auto;
}

.column {
  @apply mx-auto box-border flex w-full max-w-220 min-w-0 flex-col gap-3.5 px-5 pt-6 pb-4;
}

.column > [data-follows="true"] {
  @apply -mt-2.75;
}

.empty {
  @apply m-0 py-6 text-center ink-text-small text-ink-tertiary;
}

.stamp {
  @apply self-center pt-1 ink-text-small text-ink-tertiary tabular-nums;
}
</style>

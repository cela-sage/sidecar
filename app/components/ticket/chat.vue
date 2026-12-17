<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";
import type { TaskMeta } from "~/utils/workstream/look";

const { meta, isCompact = false } = defineProps<{ meta: TaskMeta; isCompact?: boolean }>();

const boardAssistant = $boardAssistant();
// A send fails on the composer, and a press in the turns fails under the turns, until the next press starts.
const failure = ref<string>();
const sendFailure = ref<string>();
const draft = ref("");
const scroller = useTemplateRef<HTMLElement>("scroller");

const turns = computed(() => boardAssistant.chat?.turns ?? []);
const percent = computed(() => {
  const { used = 0, limit = 1 } = boardAssistant.chat ?? {};
  return Math.round(Math.min(used / limit, 1) * 100);
});
const meterTip = computed(() => {
  const { used = 0, limit = 0 } = boardAssistant.chat ?? {};
  return `Context · ${Usage.kilo(used)} of ${Usage.kilo(limit)} tokens`;
});
const hasHistory = computed(() => turns.value.some((turn) => turn.who === "assistant" && !turn.failed));
const stopped = computed(() => {
  const last = turns.value.at(-1);
  return last?.failed && !boardAssistant.isLive ? last : undefined;
});

const send = async (): Promise<void> => {
  const text = draft.value.trim();
  if (!text || boardAssistant.isLive) return;
  sendFailure.value = undefined;
  sendFailure.value = await boardAssistant.say(text);
  if (!sendFailure.value) draft.value = "";
};

const pressed = async (run: () => Promise<string | undefined>): Promise<void> => {
  failure.value = undefined;
  failure.value = await run();
};

watch(
  () => [turns.value.length, boardAssistant.isLive],
  () => void nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight })),
  { immediate: true },
);
</script>

<template>
  <aside class="chat" aria-label="The board assistant on this ticket" :data-compact="isCompact">
    <header v-if="!isCompact" class="top">
      <h2 class="ink-text-body-strong">Assistant</h2>
    </header>
    <div v-if="!isCompact || turns.length || boardAssistant.isLive" ref="scroller" class="turns scrollbar-none">
      <div v-for="turn in turns" :key="turn.at" class="turn" :data-failed="!!turn.failed" :data-who="turn.who">
        <MarkdownMessage v-if="turn.text" :value="turn.text" />
        <div v-if="turn.proposal" class="proposal">
          <MarkdownMessage :value="turn.proposal" />
          <span v-if="turn.wrote" class="wrote">Written to the description</span>
          <Button
            v-else
            class="self-start"
            size="sm"
            variant="secondary"
            @click="pressed(() => boardAssistant.take(turn.proposal ?? ''))"
          >
            Use this description
          </Button>
        </div>
        <Button
          v-if="turn === stopped"
          class="self-start"
          size="sm"
          variant="secondary"
          @click="pressed(boardAssistant.again)"
        >
          Run it again
        </Button>
      </div>
      <ErrorLine v-if="failure" :text="failure" />
      <div v-if="boardAssistant.isLive" class="pending" role="status" aria-label="The assistant is answering">
        <span class="bone breathe" />
        <span class="bone breathe" />
        <span class="bone breathe" />
      </div>
    </div>
    <TicketComposer
      v-model="draft"
      :error="sendFailure"
      :is-busy="boardAssistant.isLive"
      label="Ask about this ticket"
      :meta="meta"
      @send="send"
    >
      <ModelPicker
        v-if="boardAssistant.chat"
        :current="boardAssistant.chat.model"
        :effort="boardAssistant.chat.effort"
        :has-history="hasHistory"
        scope="this ticket"
        tip="Model and effort for this ticket's assistant"
        @level="(effort) => pressed(() => boardAssistant.pick({ effort }))"
        @pick="(model) => pressed(() => boardAssistant.pick({ model }))"
      />
      <template #end>
        <Tooltip v-if="boardAssistant.chat?.used" :label="meterTip">
          <span class="meter focusable" :aria-label="`Context, ${percent}% used`" role="img" tabindex="0">
            <UsageContextDial :label="`${percent}%`" :percent="percent" />
          </span>
        </Tooltip>
      </template>
    </TicketComposer>
  </aside>
</template>

<style scoped>
.chat[data-compact="true"] {
  @apply px-4 pb-4;
}

.chat[data-compact="true"] .turns {
  @apply max-h-48 flex-none;
}

.chat {
  @apply flex min-h-0 min-w-0 flex-col border-l border-l-line bg-canvas;
}

.top {
  @apply flex h-11 flex-none items-center gap-2 border-b border-b-line px-4;
}

.top h2 {
  @apply m-0;
}

.turns {
  @apply relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4;
}

.turn {
  @apply flex min-w-0 flex-none flex-col gap-2 ink-text-body;
}

.turn[data-who="you"] {
  @apply max-w-[85%] self-end rounded-lg bg-surface-raised px-3 py-2;
}

.turn[data-failed="true"] {
  @apply text-danger;
}

.proposal {
  @apply flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-surface p-3;
}

.wrote {
  @apply self-start ink-text-caption text-ink-secondary;
}

.pending {
  @apply flex flex-none flex-col gap-2 py-1;
}

.bone {
  @apply h-3 rounded-full bg-surface-raised;
}

.bone:nth-child(2) {
  @apply w-5/6;
}

.bone:nth-child(3) {
  @apply w-3/5;
}

.meter {
  @apply inline-flex h-7 items-center rounded-full pr-2.25 pl-1.75 ink-text-meta-strong whitespace-nowrap text-ink-secondary;
}
</style>

<script lang="ts" setup>
import { ArrowUp } from "@lucide/vue";
import type { TaskMeta } from "~/utils/tasks";
import { TicketBoard } from "~/utils/ticket/board";

const { meta } = defineProps<{ meta: TaskMeta }>();

const RING = 2 * Math.PI * 6;

const ticket = $ticket();
const sc = useSidecar();
const tree = useOrgTree();
const draft = ref("");
const scroller = useTemplateRef<HTMLElement>("scroller");

const turns = computed(() => ticket.chat?.turns ?? []);
const filled = computed(() => {
  const { used = 0, limit = 1 } = ticket.chat ?? {};
  return Math.min(used / limit, 1);
});
const ringTip = computed(() => {
  const { used = 0, limit = 0 } = ticket.chat ?? {};
  return `${Math.round(filled.value * 100)}% of its context · ${Usage.kilo(used)} of ${Usage.kilo(limit)} tokens`;
});
const hasHistory = computed(() => turns.value.some((turn) => turn.who === "assistant" && !turn.failed));
const canTake = computed(() => meta.task.state === "backlog");
const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => {
  const project = meta.task.project;
  return project ? TicketBoard.ticketsOf(sc.catalogue.value, project).filter((one) => one.slug !== meta.slug) : [];
});

const send = async (): Promise<void> => {
  const text = draft.value.trim();
  if (!text || ticket.isLive) return;
  if (await ticket.say(text)) draft.value = "";
};

watch(
  () => [turns.value.length, ticket.isLive],
  () => void nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight })),
  { immediate: true },
);
</script>

<template>
  <aside class="chat" aria-label="The board assistant on this ticket">
    <header class="top">
      <h2 class="typo-body font-semibold">Assistant</h2>
    </header>
    <div ref="scroller" class="turns scrollbar-none">
      <div v-for="turn in turns" :key="turn.at" class="turn" :data-failed="!!turn.failed" :data-who="turn.who">
        <Prose v-if="turn.text" :value="turn.text" />
        <div v-if="turn.proposal" class="proposal">
          <Prose :value="turn.proposal" />
          <span v-if="turn.wrote" class="wrote">Written to the description</span>
          <UiButton v-else-if="canTake" size="xs" variant="secondary" @click="ticket.take(turn.proposal)">
            Use this description
          </UiButton>
        </div>
      </div>
      <div v-if="ticket.isLive" v-reveal class="pending" role="status" aria-label="The assistant is answering">
        <span class="bone" />
        <span class="bone" />
        <span class="bone" />
      </div>
    </div>
    <div v-if="ticket.chat" class="options">
      <ModelPicker
        :current="ticket.chat.model"
        :effort="ticket.chat.effort"
        :has-history="hasHistory"
        scope="this ticket"
        tip="Model and effort for this ticket's assistant"
        @level="(effort) => ticket.pick({ effort })"
        @pick="(model) => ticket.pick({ model })"
      />
      <span class="grow" />
      <span v-if="ticket.chat.used" class="ring" :data-tip="ringTip">
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <circle class="track" cx="8" cy="8" r="6" />
          <circle class="fill" cx="8" cy="8" r="6" :stroke-dasharray="`${filled * RING} ${RING}`" />
        </svg>
      </span>
    </div>
    <form class="composer" @submit.prevent="send">
      <ComposerInput
        v-model="draft"
        :candidates="candidates"
        label="Ask about this ticket"
        opens="up"
        placeholder="Ask about this ticket"
        :tickets="tickets"
        @send="send"
      />
      <UiIconButton
        aria-label="Send"
        :disabled="!draft.trim() || ticket.isLive"
        :icon="ArrowUp"
        size="sm"
        tone="primary"
        type="submit"
        variant="filled"
      />
    </form>
  </aside>
</template>

<style scoped>
.chat {
  @apply flex min-h-0 min-w-0 flex-col border-l border-l-border bg-canvas;
}

.top {
  @apply flex h-11 flex-none items-center gap-2 border-b border-b-border px-4;
}

.top h2 {
  @apply m-0;
}

.grow {
  @apply flex-1;
}

.options {
  @apply flex flex-none items-center gap-2 border-t border-t-border px-3 pt-2;
}

.ring {
  @apply inline-flex size-6 flex-none items-center justify-center rounded-full;
}

.ring svg {
  @apply size-4 -rotate-90 fill-none stroke-2;
}

.track {
  @apply stroke-border-strong;
}

.fill {
  @apply stroke-secondary;
  stroke-linecap: round;
}

.turns {
  @apply relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4;
}

.turn {
  @apply flex min-w-0 flex-none flex-col gap-2 typo-body;
}

.turn[data-who="you"] {
  @apply max-w-[85%] self-end rounded-box bg-sunken px-3 py-2;
}

.turn[data-failed="true"] {
  @apply text-error;
}

.proposal {
  @apply flex flex-col items-start gap-3 rounded-box border border-border bg-raised p-3;
}

.wrote {
  @apply typo-caption text-muted;
}

.pending {
  @apply flex flex-none flex-col gap-2 py-1;
}

.bone {
  @apply h-3 rounded-full bg-linear-90 from-sunken via-border-strong to-sunken;
  animation: cela-shimmer var(--duration-shimmer) linear infinite;
  background-size: 200% 100%;
}

.bone:nth-child(2) {
  @apply w-5/6;
}

.bone:nth-child(3) {
  @apply w-3/5;
}

@media (prefers-reduced-motion: reduce) {
  .bone {
    @apply bg-sunken bg-none;
    animation: none;
  }
}

.composer {
  @apply relative flex flex-none items-end gap-2 p-3 pt-1 pb-(--float-clear);
}

.composer > :first-child {
  @apply min-w-0 flex-1;
}
</style>

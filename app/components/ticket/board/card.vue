<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";
import { TicketFace } from "~/utils/ticket/owner";
import { TicketPrice } from "~/utils/ticket/price";
import { Steps } from "~/utils/ticket/steps";
import type { TaskMeta } from "~/utils/workstream/look";

const { meta } = defineProps<{ meta: TaskMeta }>();
const emit = defineEmits<{ open: [] }>();

const sidecar = $sidecar();
const { cards } = $board();
const column = computed(() => TicketBoard.columnOf(meta.task));
const { lead: projectLead } = $project();
const owner = computed(() => TicketFace.of({ lead: projectLead.look, sessions: sidecar.sessions, task: meta.task }));
const face = computed(() =>
  faceOf({
    ...owner.value.face,
    name: owner.value.name,
    role: owner.value.role,
    state: column.value === "doing" && owner.value.presence === "online" ? "working" : "idle",
  }),
);

const isOpen = computed(() => !Workstreams.closes(meta.task.state));
const steps = computed(() => (isOpen.value ? cards.stepsOf(meta, owner.value.key) : []));
const now = computed(() => (column.value === "next" ? undefined : Steps.nowOf(steps.value)?.name));
const ask = computed(() => cards.askOf(meta));
const tally = computed(() => (meta.cost ? TicketPrice.amount(meta.cost) : Steps.countOf(steps.value)));
</script>

<template>
  <article class="card" :data-done="column === 'done'">
    <button class="title plain-button" type="button" @click="emit('open')">{{ meta.title }}</button>
    <p v-if="now" class="now">
      <i class="dot ink-breathe" aria-hidden="true" />
      {{ now }}
    </p>
    <TicketCardAsk v-if="ask" :by="owner.key" class="ask" :card="ask" />
    <p class="who">
      <AgentAvatar :asleep="isShut(owner.role, owner.presence)" :size="24" v-bind="face" />
      <span class="name">{{ owner.name }}</span>
      <span class="tally">{{ tally }}</span>
    </p>
  </article>
</template>

<style scoped>
.card {
  @apply relative box-border flex w-full flex-none cursor-pointer flex-col gap-3 rounded-lg bg-surface-raised p-3 ink-text-body-lg transition-colors duration-quick ease-out [--ink-fill:var(--surface)];
}

.card:hover {
  @apply bg-line;
}

.card:has(.title:focus-visible) {
  @apply outline-2 outline-offset-2 outline-focus-ring;
}

.card[data-done="true"] {
  @apply text-ink-secondary;
}

.card[data-ghost="true"] {
  @apply opacity-40;
}

.title {
  @apply border-0 bg-transparent p-0 text-left font-medium text-pretty wrap-anywhere text-inherit outline-none after:absolute after:inset-0 after:content-[''];
}

.now {
  @apply m-0 flex items-baseline gap-2 ink-text-body text-pretty wrap-anywhere;
}

.dot {
  @apply size-1.5 flex-none -translate-y-0.5 rounded-full bg-ink;
}

.ask {
  @apply relative z-1 -mx-1.5 cursor-default;
}

.who {
  @apply m-0 flex items-center gap-2 ink-text-body text-ink-secondary;
}

.name {
  @apply min-w-0 truncate;
}

.tally {
  @apply ml-auto flex-none ink-text-small;
}
</style>

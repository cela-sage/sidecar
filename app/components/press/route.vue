<script lang="ts" setup>
import { AgentAvatar, Fold, Icon, Tooltip, type AskRow } from "@cela/design";
import type { PressStamp } from "~~/shared/utils/press/index.ts";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "route-ask" ? press.card : undefined));
const { face, kickerOf, lookOf, outcome, pressing, record, seat, send, whenOf, world } = usePressCard(() => press);
const channel = $channel();
const isLeads = computed(() => seat.value?.role === "PL");
const picked = ref<string>();
const picks = ref<Record<string, string>>({});
const isOpen = ref(false);

const to = computed(() => picked.value ?? card.value?.to);
const hand = computed(() => PressWorlds.handOf(world.value, to.value));
const project = computed(() => seat.value?.project);
const groups = computed(() => PressWorlds.groupsOf(world.value, { hasAgents: true, project: project.value }));

const rows = computed<AskRow[]>(() =>
  (card.value?.rows ?? []).map((row, at) => {
    const id = String(at);
    const ticket = PressWorlds.ticketOf(world.value, row.ticket);
    const done = record.value.rows[id];
    const sent = PressWorlds.sentOf(done);
    const place = PressWorlds.targetOf(world.value, picks.value[id] ?? row.to);
    return {
      id,
      action: "Hand over",
      title: ticket?.title ?? row.ticket,
      ...filled({ badge: ticket?.task.id, target: place }),
      ...(pressing.value?.row === at ? { pressing: true } : {}),
      ...(sent ? { sent: `${sent}, ${whenOf(done)}` } : {}),
      ...(done?.state === "failed" ? { detail: done.line } : {}),
    };
  }),
);
const places = computed(() => PressWorlds.groupsOf(world.value, { hasAgents: false, project: project.value }));

const handOver = (): void => {
  void send({ act: "go", ...filled({ to: picked.value }) });
};

const handRow = (id: string): void => {
  const place = picks.value[id];
  void send({ act: "go", row: Number(id), ...filled({ to: place }) });
};

const pickRow = (row: string, place: string): void => {
  picks.value = { ...picks.value, [row]: place };
};

const openThread = (): void => {
  if (outcome.value?.channel) channel.land({ slug: outcome.value.channel, ...filled({ thread: outcome.value.post }) });
};
</script>

<template>
  <PressCard
    v-if="card?.rows.length"
    v-bind="lookOf(outcome)"
    :face="face"
    go="Hand over"
    :label="kickerOf('hands over')"
    :line="card.why ?? 'Each one goes to who leads the place beside it.'"
    :rows="rows"
    :title="`Hand over ${card.rows.length} new tickets?`"
    @go="send({ act: 'go', isAll: true, places: picks })"
    @no="send({ act: 'no' })"
    @row="handRow"
  >
    <template #place="{ row, isLocked }">
      <PressPlace
        find="Find a team or domain"
        :groups="places"
        :left-out="row.target ? [row.target.id] : []"
        @pick="pickRow(row.id, $event)"
      >
        <button class="ink-ask__to" :data-empty="!row.target" :disabled="isLocked" type="button">
          <AgentAvatar v-if="row.target?.agent" v-bind="row.target.agent" :animated="false" :size="16" />
          <Icon v-else-if="row.target" name="hash" :size="12" />
          <span>{{ row.target?.label ?? "Pick a place" }}</span>
          <Icon name="chevronDown" :size="12" />
        </button>
      </PressPlace>
    </template>
  </PressCard>
  <PressCard
    v-else-if="card"
    v-bind="lookOf(outcome)"
    :error="PressWorlds.failedOf(outcome, 'Not sent.')"
    :face="hand?.face"
    go="Hand it over"
    :is-ready="!!hand"
    :label="kickerOf('hands over')"
    :line="hand?.says ?? 'Pick a domain, a team or an agent.'"
    :open="outcome?.channel ? 'Open thread' : undefined"
    :title="hand ? `Hand this to ${hand.name}?` : 'Who should get this?'"
    @go="handOver"
    @no="send({ act: 'no' })"
    @open="openThread"
  >
    <template v-if="card.handover.length" #aside>
      <button class="gets plain-button focusable" :aria-expanded="isOpen" type="button" @click="isOpen = !isOpen">
        <span>What {{ hand?.name ?? "they" }} {{ hand ? "gets" : "get" }}</span>
        <Icon class="chevron" name="chevronDown" :size="12" />
      </button>
    </template>
    <p v-if="card.why" class="why">{{ card.why }}</p>
    <Fold v-if="card.handover.length" class="handover" :open="isOpen"><slot /></Fold>
    <template v-if="isLeads" #face="{ isLocked }">
      <PressPlace find="Find an agent, team or domain" :groups="groups" :left-out="hand?.ids" @pick="picked = $event">
        <Tooltip :label="hand ? 'Someone else' : 'Pick who'">
          <button
            class="who plain-button focusable"
            :aria-label="hand ? `Someone else than ${hand.name}` : 'Pick who'"
            :disabled="isLocked"
            type="button"
          >
            <AgentAvatar v-if="hand?.face" v-bind="hand.face" class="face" :size="44" />
            <span v-else class="blank"><Icon :name="hand ? 'hash' : 'plus'" :size="16" /></span>
            <span v-if="hand" class="named">
              <span class="name">{{ hand.name }}</span>
              <span class="says">{{ hand.says }}</span>
            </span>
          </button>
        </Tooltip>
      </PressPlace>
    </template>
  </PressCard>
  <slot v-else />
</template>

<style scoped>
.gets {
  @apply flex flex-none items-center gap-1.5 rounded-sm ink-text-small text-ink-secondary;
}

.gets[aria-expanded="true"] .chevron {
  @apply rotate-180;
}

.who {
  @apply -m-1 flex flex-none items-center rounded-lg p-1 text-left text-ink-secondary transition-colors duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .who:hover {
    @apply bg-surface-raised text-ink;
  }
}

.face {
  @apply flex-none;
}

.blank {
  @apply grid size-11 flex-none place-items-center rounded-md bg-surface-raised;
}

/* The title beside the face says who it is, until the open menu makes its first line of this button. */
.named {
  @apply hidden;
}

.ink-popover__mouth .who {
  @apply m-0;
}

.ink-popover__mouth .named {
  @apply flex min-w-0 flex-1 flex-col pl-3;
}

.name {
  @apply truncate ink-text-body-strong text-ink;
}

.says {
  @apply truncate ink-text-small text-ink-secondary;
}

.handover[data-open="false"] {
  @apply -mt-4;
}

.handover {
  @apply ink-text-body-lg text-pretty text-ink;
}

.handover :deep(:is(p, ul, ol)) {
  @apply m-0;
}

.handover :deep(:is(p, ul, ol) + *) {
  @apply mt-2;
}

.handover :deep(:is(ul, ol)) {
  @apply list-disc pl-4.5;
}

.handover :deep(code) {
  @apply ink-text-body-lg;
}

.handover :deep(a) {
  @apply text-ink underline underline-offset-2;
}

.why {
  @apply m-0 ink-text-small text-pretty text-ink-secondary;
}
</style>

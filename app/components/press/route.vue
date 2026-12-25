<script lang="ts" setup>
import { AgentAvatar, Button, Fold, Icon, type AskRow } from "@cela/design";
import { PressCards, type PressStamp } from "~~/shared/utils/press/index.ts";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "route-ask" ? press.card : undefined));
const { face, kickerOf, lookOf, outcome, pressing, record, seat, send, whenOf, world } = usePressCard(() => press);
const channel = $channel();
const isChief = computed(() => seat.value?.role === "EA");
const picked = ref<string>();
const picks = ref<Record<string, string>>({});
const isOpen = ref(false);

const to = computed(() => picked.value ?? card.value?.to);
const hand = computed(() => PressWorlds.handOf(world.value, to.value));
const project = computed(() => seat.value?.project);
const groups = computed(() => PressWorlds.groupsOf(world.value, { hasAgents: true, project: project.value }));
const lines = computed(() => PressCards.linesOf(card.value?.handover ?? []));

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
        :picked="row.target?.id"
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
    <template v-if="lines.length" #aside>
      <button class="gets plain-button focusable" :aria-expanded="isOpen" type="button" @click="isOpen = !isOpen">
        <span>What {{ hand?.name ?? "they" }} {{ hand ? "gets" : "get" }}</span>
        <Icon class="chevron" name="chevronDown" :size="12" />
      </button>
    </template>
    <p v-if="card.why" class="words">{{ card.why }}</p>
    <Fold v-if="lines.length" class="handover" :open="isOpen">
      <p v-for="(line, at) in lines" :key="at" class="words">{{ line }}</p>
    </Fold>
    <template v-if="isChief" #more="{ isLocked }">
      <PressPlace find="Find an agent, team or domain" :groups="groups" :picked="to" @pick="picked = $event">
        <Button :disabled="isLocked">{{ hand ? "Someone else" : "Pick who" }}</Button>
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

.handover[data-open="false"] {
  @apply -mt-4;
}

.words {
  @apply m-0 ink-text-small text-pretty text-ink-secondary;
}

.words + .words {
  @apply mt-2;
}
</style>

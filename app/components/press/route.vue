<script lang="ts" setup>
import { AskCard, Trace, type AskRow } from "@cela/design";
import { PressCards, type PressStamp } from "~~/shared/utils/press/index.ts";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const card = computed(() => (press?.card.kind === "route-ask" ? press.card : undefined));
const { earlier, face, name, pressed, pressing, record, seat, send, shownOf, whenOf, world } = usePressCard(
  () => press,
);
const channel = $channel();
const isChief = computed(() => seat.value?.role === "EA");
const picked = ref<string>();
const picks = ref<Record<string, string>>({});
const isOpen = ref(false);

const to = computed(() => picked.value ?? card.value?.to);
const target = computed(() => PressWorlds.targetOf(world.value, to.value));
const project = computed(() => seat.value?.project);
const groups = computed(() =>
  isChief.value ? PressWorlds.groupsOf(world.value, { hasAgents: true, project: project.value }) : undefined,
);
const lines = computed(() => PressCards.linesOf(card.value?.handover ?? []));
const outcome = computed(() => record.value.card);

const rows = computed<AskRow[]>(() =>
  (card.value?.rows ?? []).map((row, at) => {
    const id = String(at);
    const ticket = PressWorlds.ticketOf(world.value, row.ticket);
    const done = record.value.rows[id];
    const sent = PressWorlds.sentOf(done);
    const place = PressWorlds.targetOf(world.value, picks.value[id] ?? row.to);
    return {
      id,
      action: "Route",
      title: ticket?.title ?? row.ticket,
      ...(ticket?.task.id ? { badge: ticket.task.id } : {}),
      ...(place ? { target: place } : {}),
      ...(pressing.value?.row === at ? { pressing: true } : {}),
      ...(sent ? { sent: `${sent}, ${whenOf(done)}` } : {}),
      ...(done?.state === "failed" ? { detail: done.line } : {}),
    };
  }),
);
const places = computed(() => PressWorlds.groupsOf(world.value, { hasAgents: false, project: project.value }));

const route = (): void => {
  void send({ act: "go", ...(picked.value ? { to: picked.value } : {}) });
};

const routeRow = (id: string): void => {
  const place = picks.value[id];
  void send({ act: "go", row: Number(id), ...(place ? { to: place } : {}) });
};

const pickRow = (row: string, place: string): void => {
  picks.value = { ...picks.value, [row]: place };
};

const openThread = (): void => {
  if (outcome.value?.channel)
    channel.land({ slug: outcome.value.channel, ...(outcome.value.post ? { thread: outcome.value.post } : {}) });
};
</script>

<template>
  <AskCard
    v-if="card && card.rows.length"
    action="Route all"
    :agent="face"
    class="press"
    :earlier="earlier"
    :kicker="PressWorlds.kickerOf({ world, seat, said: `${name} routes` })"
    :pressed="pressed"
    :reason="card.why"
    :rows="rows"
    runs="a handover to each Domain Lead"
    :sent="outcome?.line"
    :state="shownOf(outcome)"
    :targets="places"
    :title="`Route ${card.rows.length} new tickets`"
    :when="whenOf(outcome)"
    @action="send({ act: 'go', isAll: true, places: picks })"
    @dismiss="send({ act: 'no' })"
    @row="routeRow"
    @row-target="pickRow"
  />
  <AskCard
    v-else-if="card"
    :action="isChief ? 'Route it' : 'Hand it over'"
    :agent="face"
    class="press"
    :earlier="earlier"
    :error="PressWorlds.failedOf(outcome, 'Not sent.')"
    :kicker="PressWorlds.kickerOf({ world, seat, said: `${name} routes` })"
    :open="outcome?.channel ? 'Open thread' : undefined"
    :pressed="pressed"
    :reason="card.why"
    :runs="PressWorlds.runsOf(world, to)"
    :sent="outcome?.line"
    :state="shownOf(outcome)"
    :target="target"
    :targets="groups"
    :title="target ? `Route this to ${target.label}?` : 'Route this?'"
    :when="whenOf(outcome)"
    @action="route"
    @dismiss="send({ act: 'no' })"
    @open="openThread"
    @target="picked = $event"
  >
    <Trace
      v-if="lines.length"
      v-model:open="isOpen"
      class="handover"
      lead="Handover"
      :replies="lines.length > 1 ? `${lines.length} parts` : undefined"
      :summary="lines[0] ?? ''"
    >
      <p v-for="(line, at) in lines.slice(1)" :key="at" class="line">{{ line }}</p>
    </Trace>
  </AskCard>
  <slot v-else />
</template>

<style scoped>
.press {
  @apply mx-0 mt-0 mb-[1lh];
}

.handover {
  --ink-fill: var(--surface);
}

.line {
  @apply m-0 ink-text-caption text-ink-secondary;
}
</style>

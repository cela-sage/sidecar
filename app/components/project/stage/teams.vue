<script lang="ts" setup>
import type { ChartPlaces, DraftDomain } from "~/utils/project";

const { chart, cues, domain, isHung } = defineProps<{
  chart: ChartPlaces;
  /** When each team that pours out gets its shape. */
  cues: Record<string, number>;
  domain: DraftDomain;
  isHung: boolean;
}>();
const emit = defineEmits<{ lift: [event: PointerEvent, id: string]; menu: [event: MouseEvent, id: string] }>();

const flow = $projectFlow();
const rules = $projectRule();
const hand = $projectTeam();

const homeAt = computed(() => domain.teams.findIndex(({ id }) => id === hand.carried?.id));
/** The place that waits for the team in hand, which is where it stood while no lead is under it. */
const slot = computed(() => {
  const { carried } = hand;
  const isHere = carried?.into ? carried.into === domain.id : homeAt.value >= 0;
  return isHere ? carried : undefined;
});
const shown = computed(() => {
  const { teams } = domain;
  return teams.length > chart.most ? teams.slice(0, chart.most - 1) : teams;
});
const more = computed(() => domain.teams.length - shown.value.length);

/** The line down the teams ends at the last row there would be if the team in hand were let go. */
const grown = computed(() => {
  if (!hand.carried) return 0;
  return (slot.value ? 1 : 0) - (homeAt.value >= 0 ? 1 : 0);
});

/** How many places a row gives way to the team in hand. */
const shiftOf = (row: number): number => {
  if (!hand.carried || row === homeAt.value) return 0;
  const left = homeAt.value >= 0 && row > homeAt.value ? 1 : 0;
  return (slot.value && row - left >= slot.value.at ? 1 : 0) - left;
};
</script>

<template>
  <TransitionGroup
    class="teams"
    :aria-label="`${domain.name}'s teams`"
    :data-carrying="!!hand.carried"
    :data-filming="flow.filming"
    :data-hung="isHung"
    :data-ruling="!!rules.open"
    name="team"
    :style="{ '--grown': grown, '--pill': `${chart.pill}px`, '--step': `${chart.step}px`, '--top': `${chart.teams}px` }"
    tag="ul"
  >
    <ProjectStageTeam
      v-for="(team, row) in shown"
      :key="team.id"
      class="row"
      :data-pours="team.id in cues"
      :style="{ '--at': `${cues[team.id] ?? 0}s`, '--shift': shiftOf(row) }"
      :team="team"
      @lift="emit('lift', $event, team.id)"
      @menu="emit('menu', $event, team.id)"
    />
    <li v-if="more" key="more" class="row more" :style="{ '--shift': shiftOf(shown.length) }">{{ more }} more</li>
    <li
      v-if="slot"
      key="slot"
      class="slot"
      aria-hidden="true"
      :style="{ '--row': slot.at, '--wide': `${slot.width}px` }"
    />
  </TransitionGroup>
</template>

<style scoped>
.teams {
  @apply absolute top-(--top) -left-30 m-0 flex w-60 list-none flex-col items-center gap-2 p-0 transition-[top,opacity] duration-base ease-out;
}

.teams::before {
  @apply absolute -top-3.5 bottom-[calc(var(--pill)/2-var(--grown)*var(--step))] left-1/2 w-px origin-top scale-y-0 bg-line transition-transform duration-arrive ease-in-out content-[""];
}

.teams[data-hung="true"]::before {
  @apply scale-y-100;
}

.teams[data-filming="teams"]::before {
  transition-delay: 460ms;
}

.teams:empty::before {
  @apply hidden;
}

.teams[data-ruling="true"] {
  @apply pointer-events-none opacity-0;
}

.teams[data-filming],
.teams[data-hung="false"] {
  @apply pointer-events-none;
}

.row {
  @apply translate-y-[calc(var(--shift)*var(--step))] opacity-0;
}

.teams[data-carrying="true"] .row {
  @apply transition-[translate] duration-base ease-out;
}

.teams[data-hung="true"] .row {
  @apply opacity-100;
}

.teams[data-hung="true"] .row[data-pours="true"] {
  animation:
    team-shape 420ms var(--ease-out) var(--at) backwards,
    team-show 120ms linear var(--at) backwards;
}

.more {
  @apply flex h-(--pill) flex-none items-center rounded-full bg-surface-raised px-4 ink-text-body-lg text-ink-secondary;
}

.slot {
  @apply absolute top-0 left-1/2 box-border h-(--pill) w-(--wide) max-w-full -translate-x-1/2 translate-y-[calc(var(--row)*var(--step))] rounded-full border border-dashed border-line-strong transition-[translate] duration-base ease-out;
}

.team-enter-active.slot {
  @apply transition-opacity duration-quick ease-out;
}

.team-enter-from.slot {
  @apply opacity-0;
}

.team-leave-active.slot {
  @apply hidden;
}

/* One that goes to another place has left this one already. */
.team-leave-active[data-carried="true"] {
  @apply hidden;
}

/* The ones under it close in while it goes. */
.team-leave-active {
  @apply pointer-events-none transition-[height,margin,opacity] duration-quick ease-out;
}

.team-leave-to {
  @apply -mb-2 h-0 opacity-0!;
}

@keyframes team-shape {
  from {
    clip-path: inset(10px 46% round var(--radius-xl));
  }

  to {
    clip-path: inset(0 0 round var(--radius-xl));
  }
}

@keyframes team-show {
  from {
    opacity: 0;
  }
}
</style>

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

/** The place that waits for the team on its way here. */
const slot = computed(() => (hand.carried?.into === domain.id ? hand.carried : undefined));
const shown = computed(() => {
  const { teams } = domain;
  const most = chart.most - (slot.value ? 1 : 0);
  return teams.length > most ? teams.slice(0, Math.max(0, most - 1)) : teams;
});
const more = computed(() => domain.teams.length - shown.value.length);
const rows = computed(() => shown.value.length + (more.value ? 1 : 0));
</script>

<template>
  <TransitionGroup
    class="teams"
    :aria-label="`${domain.name}'s teams`"
    :data-filming="flow.filming"
    :data-hung="isHung"
    :data-ruling="!!rules.open"
    name="team"
    :style="{ '--pill': `${chart.pill}px`, '--slot': `${rows * chart.step}px`, '--top': `${chart.teams}px` }"
    tag="ul"
  >
    <ProjectStageTeam
      v-for="team in shown"
      :key="team.id"
      class="row"
      :data-pours="team.id in cues"
      :style="{ '--at': `${cues[team.id] ?? 0}s` }"
      :team="team"
      @lift="emit('lift', $event, team.id)"
      @menu="emit('menu', $event, team.id)"
    />
    <li v-if="more" key="more" class="row more">{{ more }} more</li>
    <li v-if="slot" key="slot" class="slot" aria-hidden="true" :style="{ '--wide': `${slot.width}px` }" />
  </TransitionGroup>
</template>

<style scoped>
.teams {
  @apply absolute top-(--top) -left-30 m-0 flex w-60 list-none flex-col items-center gap-2 p-0 transition-[top,opacity] duration-base ease-out;
}

.teams::before {
  @apply absolute -top-3.5 bottom-[calc(var(--pill)/2)] left-1/2 w-px origin-top scale-y-0 bg-line transition-transform duration-arrive ease-in-out content-[""];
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
  @apply opacity-0;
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
  @apply absolute top-(--slot) left-1/2 box-border h-(--pill) w-(--wide) max-w-full -translate-x-1/2 rounded-full border border-dashed border-line-strong;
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

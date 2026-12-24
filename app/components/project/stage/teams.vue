<script lang="ts" setup>
import type { ChartPlaces, DraftDomain } from "~/utils/project";

const { chart, cues, domain, isHung } = defineProps<{
  chart: ChartPlaces;
  /** When each team that pours out gets its shape. */
  cues: Record<string, number>;
  domain: DraftDomain;
  isHung: boolean;
}>();
const emit = defineEmits<{ menu: [event: MouseEvent, id: string] }>();

const flow = $projectFlow();
const rules = $projectRule();

const shown = computed(() => {
  const { teams } = domain;
  const { most } = chart;
  return teams.length > most ? teams.slice(0, most - 1) : teams;
});
const more = computed(() => domain.teams.length - shown.value.length);
</script>

<template>
  <TransitionGroup
    class="teams"
    :aria-label="`${domain.name}'s teams`"
    :data-filming="flow.filming"
    :data-hung="isHung"
    :data-ruling="!!rules.open"
    name="team"
    :style="{ '--pill': `${chart.pill}px`, '--top': `${chart.teams}px` }"
    tag="ul"
  >
    <li
      v-for="team in shown"
      :key="team.id"
      class="team"
      :data-pours="team.id in cues"
      :style="{ '--at': `${cues[team.id] ?? 0}s` }"
      @contextmenu.prevent="emit('menu', $event, team.id)"
    >
      <i class="hash" aria-hidden="true">#</i>{{ team.name }}
    </li>
    <li v-if="more" key="more" class="team">{{ more }} more</li>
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

.team {
  @apply relative box-border inline-flex h-(--pill) max-w-full flex-none items-center gap-2 truncate rounded-full bg-surface-raised px-4 ink-text-body-lg text-ink opacity-0;
}

.teams[data-hung="true"] .team {
  @apply opacity-100;
}

.teams[data-hung="true"] .team[data-pours="true"] {
  animation:
    team-shape 420ms var(--ease-out) var(--at) backwards,
    team-show 120ms linear var(--at) backwards;
}

.hash {
  @apply text-ink-tertiary not-italic;
}

.team-leave-active {
  @apply transition-opacity duration-quick ease-out;
}

.team-leave-to {
  @apply opacity-0!;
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

<script lang="ts" setup>
import { clamp } from "es-toolkit";
import type { ComponentPublicInstance } from "vue";
import type { ChartPlaces, DraftDomain, DraftTeam } from "~/utils/project";

const { chart, cues, domain, isHung } = defineProps<{
  chart: ChartPlaces;
  cues: Record<string, number>;
  domain: DraftDomain;
  isHung: boolean;
}>();
const emit = defineEmits<{ lift: [event: PointerEvent, id: string]; menu: [event: MouseEvent, id: string] }>();

const { flow, hand, rules } = $project();
const list = useTemplateRef<ComponentPublicInstance>("list");

const shown = computed(() => StagePlaces.listOf(chart, domain.teams));
const homeAt = computed(() => domain.teams.findIndex(({ id }) => id === hand.carried?.id));
const slot = computed(() => {
  const { carried } = hand;
  const isHere = carried?.into ? carried.into === domain.id : homeAt.value >= 0;
  return isHere ? carried : undefined;
});

const grown = computed(() => {
  if (!hand.carried) return 0;
  return (slot.value ? 1 : 0) - (homeAt.value >= 0 ? 1 : 0);
});

const shiftOf = (row: number): number => {
  if (!hand.carried || row === homeAt.value) return 0;
  const left = homeAt.value >= 0 && row > homeAt.value ? 1 : 0;
  return (slot.value && row - left >= slot.value.at ? 1 : 0) - left;
};

const lifted = computed(() => {
  const { carried } = hand;
  const team = domain.teams[homeAt.value];
  if (!carried || !team) return undefined;
  const { by, isLanding } = carried;
  return { isLanding, name: team.name, x: by[0], y: homeAt.value * chart.step + by[1] };
});

const showNew = async (now: DraftTeam[], was: DraftTeam[]): Promise<void> => {
  const known = new Set(was.map(({ id }) => id));
  const at = now.findIndex(({ id }) => !known.has(id));
  if (at < 0) return;
  await nextTick();
  const box: unknown = list.value?.$el;
  if (!shown.value.isLong || !(box instanceof HTMLElement)) return;
  const top = at * chart.step;
  const least = top + chart.pill - shown.value.height;
  box.scrollTo({ behavior: Motion.isReduced() ? "instant" : "smooth", top: clamp(box.scrollTop, least, top) });
};
watch(() => domain.teams, showNew);
</script>

<template>
  <div
    class="hang"
    :data-carrying="!!hand.carried"
    :data-filming="flow.filming"
    :data-hung="isHung"
    :data-long="shown.isLong"
    :data-ruling="!!rules.open"
    :style="{
      '--grown': shown.isLong ? 0 : grown,
      '--pill': `${chart.pill}px`,
      '--height': `${shown.height}px`,
      '--step': `${chart.step}px`,
      '--top': `${chart.teams}px`,
    }"
  >
    <TransitionGroup
      ref="list"
      class="teams"
      :aria-label="`${domain.name}'s teams`"
      :data-teams="domain.id"
      name="team"
      tag="ul"
    >
      <ProjectStageTeam
        v-for="(team, row) in domain.teams"
        :key="team.id"
        class="row"
        :data-pours="team.id in cues"
        :style="{ '--at': `${cues[team.id] ?? 0}s`, '--shift': shiftOf(row) }"
        :team="team"
        @lift="emit('lift', $event, team.id)"
        @menu="emit('menu', $event, team.id)"
      />
      <li
        v-if="slot"
        key="slot"
        class="slot"
        aria-hidden="true"
        :style="{ '--row': slot.at, '--wide': `${slot.width}px` }"
      />
    </TransitionGroup>
    <span
      v-if="lifted"
      class="lifted"
      aria-hidden="true"
      :data-landing="lifted.isLanding"
      :style="{ '--x': `${lifted.x}px`, '--y': `${lifted.y}px` }"
    >
      <i class="hash">#</i>
      <span class="words">{{ lifted.name }}</span>
    </span>
  </div>
</template>

<style scoped>
.hang {
  @apply absolute top-(--top) -left-30 w-60 transition-[top,opacity] duration-base ease-out;
}

.hang::before {
  @apply absolute -top-3.5 bottom-[calc(var(--pill)/2-var(--grown)*var(--step))] left-1/2 w-[calc(1px/var(--scale))] origin-top scale-y-0 bg-line transition-transform duration-arrive ease-in-out content-[""];
}

.hang[data-hung="true"]::before {
  @apply scale-y-100;
}

.hang[data-filming="teams"]::before {
  transition-delay: 460ms;
}

.hang:not(:has(.row))::before {
  @apply hidden;
}

.hang[data-ruling="true"] {
  @apply pointer-events-none opacity-0;
}

.hang[data-filming],
.hang[data-hung="false"] {
  @apply pointer-events-none;
}

.teams {
  @apply relative m-0 flex list-none flex-col items-center gap-2 p-0;
}

.hang[data-long="true"] .teams {
  @apply max-h-(--height) scrollbar-none overflow-y-auto overscroll-contain;
  overflow-anchor: none;
  mask-image: linear-gradient(
    to bottom,
    transparent,
    black var(--teams-above),
    black calc(100% - var(--teams-below)),
    transparent
  );
  animation:
    teams-above 1ms linear both,
    teams-below 1ms linear both;
  animation-timeline: scroll(self);
  animation-range:
    0 --spacing(8),
    calc(100% - --spacing(8)) 100%;
}

.row {
  @apply translate-y-[calc(var(--shift)*var(--step))] opacity-0;
}

.hang[data-carrying="true"] .row {
  @apply transition-[translate] duration-base ease-out;
}

.hang[data-hung="true"] .row {
  @apply opacity-100;
}

.hang[data-hung="true"] .row[data-pours="true"] {
  animation:
    team-shape 420ms var(--ease-out) var(--at) backwards,
    team-show 120ms linear var(--at) backwards;
}

.slot {
  @apply absolute top-0 left-1/2 box-border h-(--pill) w-(--wide) max-w-full -translate-x-1/2 translate-y-[calc(var(--row)*var(--step))] rounded-full border border-dashed border-line-strong transition-[translate] duration-base ease-out;
}

.lifted {
  @apply pointer-events-none absolute top-0 left-1/2 box-border flex h-(--pill) w-max max-w-full translate-x-[calc(var(--x)-50%)] translate-y-(--y) -rotate-3 items-center gap-2 rounded-full bg-line px-4 ink-text-body-lg text-ink shadow-float;
}

.lifted[data-landing="true"] {
  @apply rotate-0 bg-surface-raised transition-[translate,rotate,background-color] duration-base ease-out;
}

.hash {
  @apply flex-none text-ink-tertiary not-italic;
}

.words {
  @apply truncate;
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

.team-leave-active[data-carried="true"] {
  @apply hidden;
}

.team-leave-active {
  @apply pointer-events-none transition-[height,margin,opacity] duration-quick ease-out;
}

.team-leave-to {
  @apply -mb-2 h-0 opacity-0!;
}

@property --teams-above {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

@property --teams-below {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

@keyframes teams-above {
  to {
    --teams-above: --spacing(8);
  }
}

@keyframes teams-below {
  from {
    --teams-below: --spacing(8);
  }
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

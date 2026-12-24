<script lang="ts" setup>
import { Icon, IconButton, Tooltip } from "@cela/design";
import type { RuleJob } from "~/stores/project/rule";
import type { ChartPlaces, DraftTeam } from "~/utils/project";

const {
  at,
  density,
  isChip = false,
  isPicked = false,
  job,
  team,
} = defineProps<{
  density: ChartPlaces["density"];
  team: DraftTeam;
  at?: number;
  isChip?: boolean;
  isPicked?: boolean;
  job?: RuleJob["kind"];
}>();
const emit = defineEmits<{ menu: [event: MouseEvent]; named: []; open: []; remove: [] }>();

const chart = $projectChart();
const isNaming = computed(() => chart.naming?.id === team.id);
</script>

<template>
  <div class="piece">
    <div v-if="isNaming" class="row" data-naming="true">
      <span class="hash" aria-hidden="true">#</span>
      <ProjectChartField label="The team's name" @done="emit('named')" />
    </div>
    <div
      v-else
      class="row focusable"
      :aria-label="`${team.name}. Open its rules`"
      :data-chip="isChip"
      :data-picked="isPicked"
      :data-density="density"
      :data-twin="chart.twinId === team.id"
      role="button"
      tabindex="0"
      @click="emit('open')"
      @contextmenu.prevent="emit('menu', $event)"
      @keydown.enter.self.prevent="emit('open')"
      @keydown.space.self.prevent="emit('open')"
    >
      <span class="hash" aria-hidden="true">
        <span :class="{ 'ink-cue ink-swell': at !== undefined }" :style="{ '--at': at, '--for': 0.6 }">#</span>
      </span>
      <span class="name ink-kinetic__mask">
        <span :class="{ 'ink-cue ink-rise': at !== undefined }" :style="{ '--at': (at ?? 0) + 0.05, '--for': 0.7 }">{{
          team.name
        }}</span>
      </span>
      <Icon
        v-if="!isChip"
        class="rules"
        :class="{ breathe: job === 'writing' }"
        :data-writing="job === 'writing'"
        name="scroll"
      />
    </div>
    <span v-if="!isChip && !isNaming" class="go">
      <Tooltip :label="`Remove ${team.name}`">
        <IconButton icon="x" :label="`Remove ${team.name}`" size="sm" @click.stop="emit('remove')" />
      </Tooltip>
    </span>
  </div>
</template>

<style scoped>
.row {
  @apply relative box-border flex size-full cursor-pointer items-center gap-2 rounded-md pr-2 pl-2.5 ink-text-body text-ink transition-[background-color,border-radius,box-shadow,gap] duration-base ease-in-out;
}

.row[data-naming="true"] {
  @apply cursor-text;
}

.row[data-naming="true"] :deep(input) {
  @apply flex-1;
}

.row[data-naming="true"] :deep(.note) {
  @apply absolute inset-x-0 top-full bg-surface pt-1 pr-2 pb-2 pl-7.5 whitespace-normal;
}

.row:hover {
  @apply bg-surface-raised;
}

.row[data-chip="true"] {
  @apply gap-1 rounded-lg bg-surface-raised;
}

.row:not([data-density="wide"], [data-chip="true"]) {
  @apply gap-1 pr-1 ink-text-small;
}

.row[data-density="tight"]:not([data-chip="true"]) {
  @apply pl-1.5;
}

.row[data-density="tight"] .hash {
  @apply hidden;
}

.row[data-picked="true"] {
  @apply inset-ring inset-ring-line-strong;
}

.row[data-twin="true"] {
  @apply inset-ring inset-ring-ink;
}

.hash {
  @apply w-3 flex-none text-center text-ink-tertiary;
}

.hash > span {
  @apply inline-block;
}

.name {
  @apply min-w-0 flex-1 truncate;
}

.name > span {
  @apply block truncate;
}

.rules {
  @apply mr-5.5 hidden flex-none text-ink-tertiary;
}

.row:hover .rules,
.rules[data-writing="true"] {
  @apply block;
}

.row:not([data-density="wide"]):hover .rules:not([data-writing="true"]) {
  @apply hidden;
}

.row:not([data-density="wide"], [data-chip="true"]):hover .name {
  @apply mr-6;
}

.go {
  @apply absolute top-[calc(50%---spacing(3))] right-1 z-1 opacity-0 transition-opacity duration-quick ease-out;
}

.piece:hover .go,
.piece:focus-within .go {
  @apply opacity-100;
}
</style>

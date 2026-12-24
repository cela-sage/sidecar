<script lang="ts" setup>
import { Film, Icon, Tooltip } from "@cela/design";
import type { ChartStep } from "~/composables/project";
import type { RuleJob } from "~/stores/project/rule";
import type { Size } from "~/utils/project";

const { size, step } = defineProps<{ size: Size; step: ChartStep }>();

const DRAG_TYPE = "application/x-sidecar-chart";

const chart = $projectChart();
const rules = $projectRule();
const ask = $projectAsk();
const scene = useTemplateRef<HTMLElement>("scene");
const menu = useTemplateRef<{ openFor: (event: MouseEvent, id: string) => void }>("menu");
const key = useStepKey("chart");

const { coming, cues, end, film, picked, places, rest, shown, strip, title, undo } = useProjectChart({
  scene: () => scene.value ?? undefined,
  size: () => size,
  step: () => step,
});
const { enter, grow, leave } = useChartFly({ cues, picked, rest });

const held = useHeld(() => picked.value);

const isDomains = computed(() => step === "domains");
const chartCue = computed(() => (isDomains.value ? (cues.value.chart ?? -1) : -1));
const plus = computed(() => (isDomains.value ? places.value.plus : undefined));
const rows = computed(() =>
  isDomains.value ? [] : shown.value.flatMap(({ id, teams }) => teams.map((team) => ({ domainId: id, team }))),
);
const adds = computed(() => {
  const { naming } = chart;
  if (isDomains.value) return [];
  return shown.value.flatMap((domain) => {
    const id = Chart.addKey(domain.id);
    const box = rest.value.teams[id];
    return box ? [{ box, domain, id, isTyping: naming?.domainId === domain.id }] : [];
  });
});

const jobOf = (id: string): RuleJob["kind"] | undefined => rules.jobOf(id)?.kind;

const isTall = computed(() => !!rest.value.end);
const focusAdd = (id: string): void => {
  const preventScroll = !isTall.value;
  void nextTick(() =>
    scene.value?.querySelector<HTMLElement>(`[data-add="${CSS.escape(id)}"]`)?.focus({ preventScroll }),
  );
};

const backToTop = (isOpen: boolean): void => {
  if (isOpen) scene.value?.scrollTo({ behavior: Motion.isReduced() ? "instant" : "smooth", top: 0 });
};
watch(() => !!strip.value, backToTop);

const addDomain = (): void => {
  rules.close();
  chart.startDomain();
};

const drag = (event: DragEvent, id: string): void => event.dataTransfer?.setData(DRAG_TYPE, id);
const over = (event: DragEvent): void => {
  if (event.dataTransfer?.types.includes(DRAG_TYPE)) event.preventDefault();
};
const drop = (event: DragEvent, id: string): void => {
  const from = event.dataTransfer?.getData(DRAG_TYPE);
  if (!from || from === id) return;
  event.preventDefault();
  if (chart.find(from)?.team) chart.move(from, id);
  else chart.merge(from, id);
};
</script>

<template>
  <div
    ref="scene"
    class="chart"
    :data-headless="!!strip || rest.top < 0"
    :data-open="!!strip"
    :data-space="key"
    :data-tall="isTall"
    :style="{ '--end': `${rest.end ?? 0}px` }"
  >
    <ProjectTitle :key="step" :at="cues.title ?? -1" class="title" :style="{ '--y': `${rest.top}px` }" :text="title" />

    <TransitionGroup class="lines ink-cue ink-in" name="line" :style="{ '--at': chartCue, '--dy': '0px' }" tag="div">
      <i v-for="line in places.lines" :key="line.key" class="line" :style="Chart.styleOf(line)" />
    </TransitionGroup>

    <ProjectChartChief :at="chartCue" :is-strip="!!strip" :style="Chart.styleOf(places.chief)" />

    <TransitionGroup :css="false" @enter="enter" @leave="leave">
      <ProjectChartCard
        v-for="domain in shown"
        :key="domain.id"
        :at="isDomains ? cues[domain.id] : undefined"
        class="flies"
        :data-id="domain.id"
        :domain="domain"
        :density="places.density"
        :draggable="!strip && chart.naming?.id !== domain.id"
        :is-coming="coming.has(domain.id)"
        :is-picked="rules.open?.id === domain.id"
        :job="jobOf(domain.id)"
        :remove-label="isDomains && !strip && chart.canRemove ? `Remove ${chart.labelOf(domain)}` : undefined"
        :shape="places.shape"
        :style="Chart.styleOf(places.domains[domain.id] ?? rest.chief)"
        :width="places.domains[domain.id]?.w ?? 0"
        @dragover="over"
        @dragstart.self="drag($event, domain.id)"
        @drop="drop($event, domain.id)"
        @menu="menu?.openFor($event, domain.id)"
        @named="focusAdd('domain')"
        @open="rules.show(domain.id)"
        @remove="chart.remove(domain.id)"
      />
      <ProjectChartRow
        v-for="{ team, domainId } in rows"
        :key="team.id"
        :at="cues[team.id]"
        class="flies"
        :data-away="!!strip && !strip.teams[team.id]"
        :data-id="team.id"
        :draggable="!strip"
        :is-chip="!!strip"
        :density="places.density"
        :is-picked="rules.open?.id === team.id"
        :job="jobOf(team.id)"
        :style="Chart.styleOf(places.teams[team.id] ?? rest.teams[team.id] ?? rest.chief)"
        :team="team"
        @dragstart.self="drag($event, team.id)"
        @menu="menu?.openFor($event, team.id)"
        @named="focusAdd(domainId)"
        @open="rules.show(team.id)"
        @remove="chart.remove(team.id)"
      />
    </TransitionGroup>

    <ProjectChartAdd
      v-for="{ box, domain, id, isTyping } in adds"
      :key="id"
      :at="cues[id]"
      class="flies"
      :data-away="!!strip"
      :density="places.density"
      :domain="domain"
      :is-typing="isTyping"
      :style="Chart.styleOf(box)"
      @named="focusAdd(domain.id)"
    />

    <div v-if="plus" class="flies" :style="Chart.styleOf(plus)">
      <div class="opens ink-cue ink-in" :style="{ '--at': cues.plus ?? -1 }">
        <Tooltip label="Add a domain">
          <button
            class="plus plain-button focusable"
            aria-label="Add a domain"
            data-add="domain"
            type="button"
            @click="addDomain"
          >
            <Icon name="plus" :size="20" />
          </button>
        </Tooltip>
      </div>
    </div>

    <ProjectChartUndo :undo="undo" @undo="ask.undo()" />

    <Transition :css="false" @enter="grow">
      <div
        v-if="held"
        class="flies grown"
        :data-folding="!picked"
        :inert="!picked"
        :style="Chart.styleOf(picked ? held.to : held.from)"
      >
        <ProjectChartRule
          :id="held.id"
          class="written"
          :label="held.label"
          :style="{ '--written-h': `${held.to.h}px`, '--written-w': `${held.to.w}px` }"
        />
      </div>
    </Transition>

    <Film v-if="film" :key="film.id" class="film" :make="film.make" @end="end" />
    <ProjectChartMenu ref="menu" />
  </div>
</template>

<style scoped>
.chart {
  @apply absolute inset-0;
}

.chart[data-tall="true"] {
  @apply scroll-pt-14 scroll-pb-34 scrollbar-none overflow-y-auto mask-t-from-[calc(100%---spacing(14))] mask-t-to-[calc(100%---spacing(11))] mask-b-from-[calc(100%---spacing(34))] mask-b-to-[calc(100%---spacing(30))];
}

.chart[data-tall="true"]::after {
  @apply absolute top-(--end) h-34 w-px content-[""];
}

.chart[data-tall="true"][data-open="true"] {
  @apply overflow-hidden;
}

/* The chart passes through the headline's place on its way back, so the headline waits until it has. */
.title {
  @apply absolute inset-x-0 top-0 translate-y-(--y) transition-[translate,opacity] delay-350 duration-slow ease-out motion-reduce:transition-none;
}

.chart[data-headless="true"] .title {
  @apply pointer-events-none translate-y-[calc(var(--y)---spacing(4))] opacity-0 delay-0 duration-quick;
}

.flies,
.line {
  @apply absolute top-0 left-0 h-(--h) w-(--w) translate-x-(--x) translate-y-(--y) transition-[translate,width,height,opacity] duration-travel ease-in-out motion-reduce:transition-none;
}

.flies:is(:hover, :focus-within) {
  @apply z-1;
}

.flies[data-gone="true"] {
  @apply pointer-events-none overflow-hidden opacity-0;
}

.flies[data-away="true"] {
  @apply pointer-events-none opacity-0;
}

.lines {
  @apply pointer-events-none absolute inset-0;
}

.line {
  @apply bg-line-strong;
}

.line-enter-active {
  @apply transition-opacity delay-350 duration-base ease-out;
}

.line-leave-active {
  @apply transition-opacity duration-instant ease-out;
}

.line-enter-from,
.line-leave-to {
  @apply opacity-0;
}

.opens,
.opens > :deep(.ink-tip) {
  @apply block size-full;
}

.plus {
  @apply grid size-full place-items-center rounded-lg border border-dashed border-line-strong text-ink-tertiary transition-colors duration-quick ease-out hover:text-ink;
}

.grown {
  @apply z-2 overflow-hidden rounded-xl border border-line-strong bg-surface-raised p-3;
  --ink-fill: var(--surface);
}

/* It folds into the card it grew out of, which is under it by then. */
.grown[data-folding="true"] {
  @apply pointer-events-none opacity-0;
  transition-delay: 0s, 0s, 0s, var(--duration-slow);
  transition-duration: var(--duration-travel), var(--duration-travel), var(--duration-travel), var(--duration-slow);
}

/* Laid out at the size it ends at, so its lines hold still while the card opens over them. */
.written {
  @apply h-[calc(var(--written-h)---spacing(6.5))] w-[calc(var(--written-w)---spacing(6.5))] transition-opacity duration-base ease-out starting:opacity-0;
}

.film {
  @apply pointer-events-none absolute inset-0 z-3;
}
</style>

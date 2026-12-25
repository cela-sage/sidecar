<script lang="ts" setup>
import { Agent, AgentAvatar } from "@cela/design";
import type { VoicePick } from "~~/shared/utils/project";
import { vHug } from "~/utils/hug";
import type { ChartPlaces, DraftDomain, Seat } from "~/utils/project";

const { chart, cues, domain, isComing, isHung, lane, seat } = defineProps<{
  /** Its place among the leads. */
  at: number;
  chart: ChartPlaces;
  /** When each team that pours out gets its shape. */
  cues: Record<string, number>;
  domain: DraftDomain;
  /** Its ink is still on the way down. */
  isComing: boolean;
  isHung: boolean;
  lane: number;
  seat: Seat;
}>();
const emit = defineEmits<{ lift: [event: PointerEvent, id: string]; menu: [event: MouseEvent, id: string] }>();

const FACE = 96;
// Under this the names of two leads who stand aside would touch.
const TIGHT = 104;
const MOVES: Record<VoicePick["name"], string> = {
  cheeky: "spin",
  hype: "hop",
  nerdy: "nod",
  own: "nod",
  real: "nod",
  straight: "nod",
};

const flow = $projectFlow();
const leads = $projectChart();
const rules = $projectRule();
const voices = $projectVoices();
const hand = $projectTeam();
const root = useTemplateRef<HTMLElement>("root");

const isRuled = computed(() => rules.open === domain.id);
const isOpen = computed(() => voices.open === domain.id);
const isAside = computed(() => !!voices.open && !isOpen.value);
const isWriting = computed(() => !domain.texts || voices.isWriting(domain.id));
const isGiving = computed(() => domain.teams.some(({ id }) => id === hand.carried?.id));
const isTaking = computed(() => hand.carried?.into === domain.id && !isGiving.value);
const job = computed(() => rules.jobOf(domain.id)?.kind);
const state = computed(() => {
  const isBusy = isRuled.value ? job.value === "changing" || job.value === "writing" : voices.isWriting(domain.id);
  return isBusy && (isRuled.value || flow.step === "voices") ? "thinking" : "idle";
});
const face = computed(() => leads.leadFace(domain, state.value));
const tone = computed(() => Agent.hue(Agent.colorOf(face.value)));

const play = (move: string): void => {
  root.value?.querySelector("ink-avatar")?.play(move);
};

const press = (): void => {
  if (flow.step === "chart") return isRuled.value ? rules.close() : rules.show(domain.id);
  if (flow.step !== "voices") return play("hop");
  if (isOpen.value) voices.close();
  else voices.show(domain.id);
};

const pick = (voice: VoicePick["name"]): void => {
  voices.pick(domain.id, voice);
  play(MOVES[voice]);
};

watch(job, (now) => now === "proposed" && play("nod"));
watch(isTaking, (now) => now && play("nod"));
watch(
  () => domain.outfit?.worn.id,
  (worn) => worn && play("hop"),
);
watch(
  () => domain.texts?.own?.line,
  (line) => line && flow.step === "voices" && play("nod"),
);
</script>

<template>
  <div
    ref="root"
    class="lead"
    :data-aside="isAside"
    :data-coming="isComing"
    :data-filming="flow.filming"
    :data-giving="isGiving"
    :data-open="isOpen"
    :data-ruled="isRuled"
    :data-ruling="!!rules.open"
    :data-step="flow.step"
    :data-tight="isAside && lane < TIGHT"
    :style="{
      '--lane': `${lane}px`,
      '--n': at,
      '--s': seat.size / FACE,
      '--size': `${seat.size}px`,
      '--who': tone,
      '--x': `${seat.at[0]}px`,
      '--y': `${seat.at[1]}px`,
    }"
  >
    <i class="drop" />
    <ProjectStageTakes v-if="isOpen && domain.texts" :is-writing="isWriting" :texts="domain.texts" @pick="pick" />
    <button
      class="press plain-button focusable"
      :aria-expanded="isOpen || isRuled"
      :aria-label="`${domain.lead}, ${domain.name}`"
      type="button"
      @click.stop="press"
      @contextmenu.prevent="flow.step === 'chart' && emit('menu', $event, domain.id)"
    >
      <Transition name="line">
        <span v-if="flow.step === 'voices' && !voices.open" v-hug class="line">
          <ProjectDots v-if="isWriting" />
          <template v-else-if="domain.texts">{{ DraftVoices.lineOf(domain.texts) }}</template>
        </span>
      </Transition>
      <span class="spot">
        <span class="face" :data-film="domain.lead"><AgentAvatar :size="FACE" v-bind="face" /></span>
      </span>
      <ProjectStageTag :domain="domain" />
    </button>
    <ProjectStageTeams
      v-if="flow.step === 'chart'"
      :chart="chart"
      :cues="cues"
      :domain="domain"
      :is-hung="isHung"
      @lift="(event, id) => emit('lift', event, id)"
      @menu="(event, id) => emit('menu', event, id)"
    />
  </div>
</template>

<style scoped>
.lead {
  --wide: --spacing(32);

  @apply absolute top-0 left-0 size-0 translate-x-(--x) translate-y-(--y) transition-[translate,opacity] duration-travel ease-in-out motion-reduce:transition-none;
}

.lead[data-giving="true"],
.lead[data-open="true"] {
  @apply z-3;
}

.lead[data-step="chart"] {
  --wide: calc(var(--lane) - --spacing(4.5));
}

.lead[data-aside="true"] {
  --wide: min(--spacing(32), var(--lane));
}

.lead[data-ruling="true"] {
  --wide: --spacing(20);
}

.lead[data-ruling="true"][data-ruled="false"],
.lead[data-step="name"] {
  @apply pointer-events-none opacity-0;
}

/* It fades where it stood, and the ink goes on from there. */
.lead[data-filming="name"] {
  transition-delay: var(--duration-base), 0s;
  transition-duration: 0s, var(--duration-base);
}

.press {
  @apply absolute top-[calc(var(--size)/-2---spacing(1.25))] left-[calc(var(--wide)/-2)] flex w-(--wide) flex-col items-center rounded-xl border-0 bg-transparent p-0 pt-1.25 transition-[top] duration-travel ease-in-out motion-reduce:transition-none;
}

.lead[data-ruling="true"] .press,
.lead[data-step="name"] .press {
  @apply pointer-events-none;
}

.lead[data-ruled="true"] .press {
  @apply pointer-events-auto;
}

/* What is raised under the pointer is what a press opens. */
.press::before {
  @apply absolute inset-x-0 -top-2 -bottom-1.5 -z-1 rounded-xl bg-surface-raised opacity-0 transition-opacity duration-quick ease-out content-[""];
}

.lead[data-step="chart"][data-ruling="false"] .press:hover::before {
  @apply opacity-60;
}

.lead:not([data-step="chart"]) .press::before {
  @apply hidden;
}

.spot {
  @apply relative block size-(--size) flex-none transition-[width,height] duration-travel ease-in-out motion-reduce:transition-none;
}

.face {
  @apply absolute top-1/2 left-1/2 -mt-12 -ml-12 grid size-24 scale-(--s) leading-none transition-[scale] duration-travel ease-in-out motion-reduce:transition-none;
}

.press:hover .line {
  @apply bg-line;
}

.line {
  @apply absolute bottom-[calc(100%+--spacing(8))] left-1/2 w-max max-w-[calc(var(--lane)---spacing(3.5))] -translate-x-1/2 rounded-bubble bg-surface-raised px-4 py-3 text-left ink-text-heading font-normal text-pretty text-ink transition-colors duration-quick ease-out;
  transform-origin: 50% calc(100% + 60px);
}

.line::before {
  @apply absolute inset-x-0 top-full h-8 content-[""];
}

.line::after {
  @apply absolute -bottom-1 left-1/2 -ml-1.75 size-3.5 rotate-45 rounded-xs bg-inherit content-[""];
}

.line-enter-active {
  @apply transition-[scale,opacity] duration-arrive ease-out;
  transition-delay: calc(var(--n) * 160ms + 300ms);
  @apply motion-reduce:transition-none;
}

.line-leave-active {
  @apply transition-[scale,opacity] duration-base ease-out motion-reduce:transition-none;
}

.line-enter-from,
.line-leave-to {
  @apply scale-40 opacity-0;
}

.drop {
  @apply absolute -top-21.5 left-0 h-8 w-px origin-top bg-line opacity-0 transition-[opacity,scale] duration-base ease-out;
}

.lead[data-step="chart"][data-ruling="false"] .drop {
  @apply opacity-100;
}

.lead[data-filming="domains"] .drop {
  animation: show-in var(--duration-arrive) var(--ease-out) 900ms backwards;
}

.lead[data-coming="true"] .drop {
  animation: show-in var(--duration-arrive) var(--ease-out) 500ms backwards;
}

/* A press lands on a lead only once it is drawn. */
.lead[data-filming="domains"] .press {
  animation: wait 1ms calc(var(--n) * 50ms + 1570ms) backwards;
}

.lead[data-coming="true"] .press {
  animation: wait 1ms 1140ms backwards;
}

@keyframes show-in {
  from {
    opacity: 0;
  }
}

@keyframes wait {
  from,
  to {
    pointer-events: none;
  }
}
</style>

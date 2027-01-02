<script lang="ts" setup>
import { Agent, AgentAvatar } from "@cela/design";
import type { VoicePick } from "~~/shared/utils/project";
import type { DraftTexts, Seat } from "~/utils/project";

const {
  at = 0,
  face,
  id,
  isAsleep,
  isExpanded,
  isTexting,
  job,
  lane,
  name,
  note,
  scale = 1,
  seat,
  texts,
} = defineProps<{
  at?: number;
  face: Agent;
  id: string;
  isAsleep?: boolean;
  isExpanded?: boolean;
  isTexting?: boolean;
  job: string;
  lane: number;
  name: string;
  note?: string;
  scale?: number;
  seat: Seat;
  texts?: DraftTexts;
}>();
const emit = defineEmits<{ menu: [event: MouseEvent]; press: [] }>();

const FACE = 96;
// Under this the names of two who stand aside would touch.
const TIGHT = 104;
const NARROW = 140;
const MOVES: Record<VoicePick["name"], string> = {
  cheeky: "spin",
  hype: "hop",
  nerdy: "nod",
  own: "nod",
  real: "nod",
  straight: "nod",
  unfiltered: "spin",
};

const { flow, rules, voices } = $project();
const root = useTemplateRef<HTMLElement>("root");

const size = computed(() => seat.size / scale);
const isOpen = computed(() => voices.open === id);
const isAside = computed(() => !!voices.open && !isOpen.value);
const isWriting = computed(() => !texts || voices.isWriting(id));
const tone = computed(() => Agent.hue(Agent.colorOf(face)));

const play = (move: string): void => {
  root.value?.querySelector("ink-avatar")?.play(move);
};

const press = (): void => {
  if (!isTexting) return emit("press");
  if (isOpen.value) voices.close();
  else voices.show(id);
};

const pick = (voice: VoicePick["name"]): void => {
  voices.pick(id, voice);
  play(MOVES[voice]);
};

watch(
  () => texts?.own?.line,
  (line) => line && isTexting && play("nod"),
);

defineExpose({ play });
</script>

<template>
  <div
    ref="root"
    class="lead"
    :data-aside="isAside"
    :data-filming="flow.filming"
    :data-narrow="lane < NARROW"
    :data-open="isOpen"
    :data-ruling="!!rules.open"
    :data-step="flow.step"
    :data-tight="isAside && lane < TIGHT"
    :style="{
      '--lane': `${lane}px`,
      '--n': at,
      '--s': size / FACE,
      '--scale': scale,
      '--size': `${size}px`,
      '--who': tone,
      '--x': `${seat.at[0]}px`,
      '--y': `${seat.at[1]}px`,
    }"
  >
    <ProjectPersonTakes v-if="isOpen && texts" :is-writing="isWriting" :texts="texts" @pick="pick" />
    <button
      class="press plain-button focusable"
      :aria-expanded="isOpen || isExpanded"
      :aria-label="`${name}, ${job}`"
      type="button"
      @click.stop="press"
      @contextmenu.prevent="emit('menu', $event)"
    >
      <ProjectPersonText v-if="isTexting" :is-writing="isWriting" :texts="texts" />
      <span class="spot">
        <span class="face" :data-film="name"><AgentAvatar :asleep="isAsleep" :size="FACE" v-bind="face" /></span>
      </span>
      <ProjectPersonTag :job="job" :name="name" :note="note" :texts="isTexting ? texts : undefined" />
    </button>
    <slot />
  </div>
</template>

<style scoped>
.lead {
  --wide: --spacing(32);

  @apply absolute top-0 left-0 size-0 translate-x-(--x) translate-y-(--y) scale-(--scale) transition-[translate,opacity,scale] duration-travel ease-in-out motion-reduce:transition-none;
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
.lead[data-step="name"],
.lead[data-step="running"][data-aside="true"] {
  @apply pointer-events-none opacity-0;
}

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

.lead[data-filming="domains"] .press {
  animation: wait 1ms calc(var(--n) * 50ms + 1570ms) backwards;
}

.lead[data-coming="true"] .press {
  animation: wait 1ms 1140ms backwards;
}

@keyframes wait {
  from,
  to {
    pointer-events: none;
  }
}
</style>

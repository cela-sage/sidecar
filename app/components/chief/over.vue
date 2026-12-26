<script lang="ts" setup>
import { useElementSize } from "@vueuse/core";
import type { ChiefPlace } from "~/stores/chief";
import type { LayoutBox } from "~/utils/layout-box";

const LINE = 56;
const FACE = 28;
const WIDE = 848;
// What stays free between the panel and the edge of the project behind it.
const EDGE = 16;
// How much lighter it is halfway, where it is nothing but a pill on its way.
const LIT = 7;
const TEXTS = { lift: 0.8, radius: 22, width: 392 };

const { project } = defineProps<{ project: HTMLElement }>();

const chief = $chief();
const layout = $layout();
const inner = useTemplateRef<HTMLElement>("inner");
const bar = useTemplateRef<HTMLElement>("bar");
const texts = useTemplateRef<HTMLElement>("texts");
const home = ref<LayoutBox & { face: number }>({ face: 22, height: 32, width: 68, x: 0, y: 0 });

const { height: told } = useElementSize(texts, undefined, { box: "border-box" });
const { isHome, isLanded, parts } = useChiefFlight({
  isOut: () => chief.isCalled,
  isTexting: () => !!chief.textsFrom && !!told.value,
});
const { foot, low, radius, width } = useStepBack({ back: () => parts.value.back, project: () => project });
const { height } = useElementSize(inner, undefined, { box: "border-box" });
// On its way home it folds from the height it had, whatever the chat in it turns into.
const whole = ref(LINE);
watch(height, (now) => chief.isCalled && (whole.value = now), { flush: "sync" });

useTrafficLights(() => (chief.isOut ? (bar.value ?? undefined) : undefined));

const measure = (): void => {
  const call = project.querySelector<HTMLElement>('[data-region="chief-call"]');
  const face = call?.querySelector<HTMLElement>("ink-avatar");
  if (call?.offsetWidth) home.value = { ...layoutBoxOf(call), face: face?.offsetWidth ?? home.value.face };
};

watch([() => chief.isCalled, () => chief.textsFrom, () => layout.width, () => layout.height], measure, {
  flush: "sync",
});
const place = computed<ChiefPlace>(() => {
  if (isHome.value) return "home";
  return isLanded.value ? "over" : "moving";
});
watch(place, (now) => (chief.place = now), { flush: "sync", immediate: true });
watchSyncEffect(() => (chief.isTexting = !!chief.textsFrom || !!parts.value.told));
// It keeps the height it had while its words leave.
const grown = ref(0);
watch(told, (now) => now && (grown.value = now), { flush: "sync" });

const mix = ([from, to]: [from: number, to: number], at: number): number => from + (to - from) * at;
const wide = computed(() => Math.min(WIDE, width.value - 2 * EDGE));

const box = computed(() => {
  const { across, down, hint, keys, last, line, say, second, tall, told, wide: widened, words } = parts.value;
  const { face, x, y } = home.value;
  const height = mix([home.value.height, grown.value], told);
  const narrow = mix([home.value.width, TEXTS.width], told);
  const pill = mix([home.value.height, LINE], line);
  const texting = told * (1 - line);
  const row = pill + (grown.value - home.value.height) * texting;
  const now = mix([narrow, wide.value], widened);
  const isGrown = isLanded.value && chief.isCalled;
  return {
    "--down": down,
    "--eye-x": `${mix([pill / 2, FACE], texting)}px`,
    "--eye-y": `${mix([pill / 2, grown.value - FACE], texting)}px`,
    "--face": mix([mix([face / FACE, 1], line), 1], texting),
    "--hint": 1 - hint,
    "--keys": keys,
    "--last": last,
    "--row": line,
    "--lit": `${LIT * Math.sin(Math.PI * down) * (1 - tall)}%`,
    "--lift": Math.max(down, told * TEXTS.lift),
    "--round": `${mix([pill / 2, TEXTS.radius], texting)}px`,
    "--said": 1 - told,
    "--say": say,
    "--second": second,
    "--wide": `${wide.value}px`,
    "--words": words,
    bottom: `${layout.height - mix([y + height, foot.value - EDGE], down)}px`,
    height: isGrown ? undefined : `${row + (whole.value - LINE) * tall}px`,
    left: `${mix([x + narrow / 2, layout.width / 2], across) - now / 2}px`,
    width: `${now}px`,
  };
});

const veil = computed(() => ({
  "--corner": `${radius}px`,
  "--low": `${low.value}px`,
  opacity: parts.value.back,
}));
</script>

<template>
  <Teleport :to="project">
    <div v-if="chief.isOut" class="veil" :data-open="chief.isCalled" :style="veil" @click="chief.dismiss" />
  </Teleport>
  <div v-show="chief.isOut" ref="bar" class="bar" aria-hidden="true" />
  <section
    v-show="chief.isOut || chief.isTexting"
    :aria-label="ROLE_NAME.EA"
    class="panel"
    data-region="chief-over"
    :data-landed="isLanded && chief.isCalled"
    :data-narrow="parts.wide < 0.5"
    :role="chief.isCalled ? 'dialog' : 'group'"
    :style="box"
  >
    <ChiefHint class="hint" />
    <div v-if="chief.isTexting" ref="texts" class="texts" :inert="!chief.textsFrom"><ChiefTexts /></div>
    <div ref="inner" class="inner" :inert="!chief.isCalled"><ChiefPrompt /></div>
  </section>
</template>

<style scoped>
/* What is global keeps its size and its light, and the project behind it goes dark, most where the chat stands. */
.veil {
  @apply pointer-events-none absolute inset-0 z-40 will-change-[opacity];
  background: linear-gradient(
    color-mix(in srgb, var(--canvas) 50%, transparent) 50%,
    color-mix(in srgb, var(--canvas) 82%, transparent) 78%
  );
}

/* It has its last shape from the start, so the veil is drawn once and only fades. */
.veil::after {
  @apply absolute inset-x-0 top-0 bottom-(--low) rounded-(--corner) inset-ring inset-ring-line content-[''];
}

.veil[data-open="true"] {
  @apply pointer-events-auto cursor-pointer;
}

.bar {
  @apply absolute inset-x-0 top-0 h-11;
}

.shell[data-drags="true"] .bar {
  app-region: drag;
}

.shell[data-drags="true"] :is(.veil, .panel) {
  app-region: no-drag;
}

.panel {
  @apply absolute z-25 flex flex-col justify-end overflow-clip;
  border-radius: var(--round);
  background: color-mix(in oklab, var(--surface-raised), var(--ink) var(--lit));
  box-shadow: 0 calc(16px * var(--lift)) calc(40px * var(--lift))
    color-mix(in srgb, var(--scrim) calc(100% * var(--lift)), transparent);
}

.hint {
  @apply absolute left-8.25;
  bottom: var(--eye-y);
  translate: 0 50%;
  opacity: var(--hint);
}

.inner {
  @apply flex-none;
}

.texts {
  @apply absolute top-0 left-0 z-1 max-h-90 w-98 scrollbar-none overflow-y-auto;
  opacity: var(--say);
}

.panel :deep(.dock) {
  @apply max-w-none p-0;
}

.panel :deep(.dock::before),
.panel :deep(.dock > .foot) {
  @apply hidden;
}

/* The face stands in the middle of the round end, and the bubbles keep one distance from the edge all around. */
.panel :deep(.dock .ink-composer:has(> .ink-composer__start)) {
  @apply min-h-14 rounded-none bg-transparent p-2.5;
}

.panel :deep(.dock .ink-composer__start) {
  @apply m-0;
}

.panel :deep(.dock .ink-composer__tray) {
  @apply -mx-2.5 -mt-2.5;
  flex-basis: var(--wide);
  min-width: var(--wide);
}

.panel :deep([data-region="prompt-said"] > :has(> *)) {
  @apply px-2.5 pt-2.5 pb-3;
}

.panel :deep(.shelf:has(> .shelf)) {
  @apply px-1.5 pt-1.5;
}

.panel :deep([data-region="prompt-said"]:has(> * > *) + .shelf) {
  @apply pt-0;
}

.panel :deep(.ink-composer-field > :not(.ink-composer)) {
  @apply px-3.5 pb-3.5;
}

/* It is there from the start, and only grows. */
.panel :deep(.face) {
  @apply animate-none;
}

.panel[data-landed="false"] .inner {
  translate: 0 calc(28px - var(--eye-y));
}

.panel[data-landed="false"] :deep(.ink-composer__start) {
  translate: calc(var(--eye-x) - 28px) 0;
  scale: var(--face);
}

.panel[data-landed="false"] :deep(.ink-composer__tray) {
  opacity: var(--said);
}

.panel[data-landed="false"] :deep(.composer-input) {
  opacity: var(--words);
  translate: calc((var(--row) - 1) * --spacing(5.25)) 0;
}

.panel[data-landed="false"] :deep(.ink-composer > :not(.ink-composer__tray, .ink-composer__start, .composer-input)) {
  opacity: var(--keys);
}

.panel[data-narrow="true"] :deep(.ink-composer > :not(.ink-composer__tray, .ink-composer__start, .composer-input)) {
  @apply hidden;
}

.panel[data-landed="false"] :deep([data-region="prompt-said"] > * > :nth-last-child(2)) {
  opacity: var(--second);
  translate: 0 calc((1 - var(--second)) * --spacing(2.5));
}

.panel[data-landed="false"] :deep([data-region="prompt-said"] > * > :last-child) {
  opacity: var(--last);
  translate: 0 calc((1 - var(--last)) * --spacing(2.5));
}
</style>

<script lang="ts" setup>
import { AgentAvatar, Icon, IconButton, Tooltip } from "@cela/design";
import type { RuleJob } from "~/stores/project/rule";
import type { ChartPlaces, DraftDomain } from "~/utils/project";

const {
  at,
  density,
  domain,
  isComing = false,
  isPicked = false,
  job,
  removeLabel,
  shape,
  width,
} = defineProps<{
  density: ChartPlaces["density"];
  domain: DraftDomain;
  shape: ChartPlaces["shape"];
  width: number;
  /** When its ink opens it, in seconds from the step's start. */
  at?: number;
  isComing?: boolean;
  isPicked?: boolean;
  job?: RuleJob["kind"];
  removeLabel?: string;
}>();
const emit = defineEmits<{ menu: [event: MouseEvent]; named: []; open: []; remove: [] }>();

const NAME_PX = 28;
const ICON_PX = 28;
// How large the name is drawn on each shape, how far a long one shrinks, and what its card keeps clear beside it.
const NAME = {
  big: { clear: 48, least: 0.72, scale: 0.857 },
  chip: { clear: 48, least: 1, scale: 0.5 },
  row: { clear: 72, least: 0.85, scale: 0.571 },
  under: { clear: 20, least: 0.85, scale: 0.5 },
};

const chart = $projectChart();
const isNaming = computed(() => chart.naming?.id === domain.id);
const isTwin = computed(() => chart.twinId === domain.id);
const icon = computed(() => NameIcon.pick({ icon: domain.icon, name: domain.name }));

// A card too narrow for its name beside the face has it under the face.
const form = computed(() => (shape === "row" && density !== "wide" ? "under" : shape));
const look = computed(() => NAME[form.value]);
const written = computed(() => Pen.width(domain.name, NAME_PX));
const clear = computed(() => (width - look.value.clear) / look.value.scale);
const hasIcon = computed(() => density === "wide" && written.value * look.value.least + ICON_PX <= clear.value);
const room = computed(() => Math.max(0, clear.value - (hasIcon.value ? ICON_PX : 0)));
const fit = computed(() => Math.max(look.value.least, Math.min(1, room.value / (written.value || 1))));
const scale = computed(() => look.value.scale * fit.value);

const isWriting = computed(() => job === "writing");
const sub = computed(() => {
  if (job === "failed" && !domain.rule) return "Its rules were not written";
  return domain.note || (isWriting.value ? "Writing its rules" : "");
});

const open = (): void => {
  if (!isNaming.value) emit("open");
};
</script>

<template>
  <div class="piece" :data-shape="form" :data-naming="isNaming">
    <div class="opens" :class="{ 'ink-cue ink-open': at !== undefined }" :style="{ '--at': at, '--for': 0.55 }">
      <div
        class="card focusable"
        :aria-label="isNaming ? 'A new domain' : `${domain.name}, led by ${domain.lead}. Open its rules`"
        :data-picked="isPicked"
        :data-twin="isTwin"
        role="button"
        :style="{ '--name': scale, '--room': `${room / fit}px` }"
        :tabindex="isNaming ? -1 : 0"
        @click="open"
        @contextmenu.prevent="emit('menu', $event)"
        @keydown.enter.self.prevent="open"
        @keydown.space.self.prevent="open"
      >
        <span class="face" :data-coming="isComing">
          <AgentAvatar
            v-if="domain.lead"
            :data-film="domain.lead"
            :data-space="`face-${domain.lead}`"
            data-space-move="carry"
            :size="56"
            v-bind="faceOf({ name: domain.lead, role: 'DL' })"
          />
          <span v-else class="seat" />
        </span>
        <span v-if="isNaming" class="naming"
          ><ProjectChartField label="The domain's name" @done="emit('named')"
        /></span>
        <template v-else>
          <span class="name"
            ><Icon v-if="hasIcon" :name="icon" :size="20" /><span class="word">{{ domain.name }}</span></span
          >
          <span class="lead" :data-coming="isComing">{{ domain.lead }}<span class="leads"> leads</span></span>
          <span class="sub" :class="{ breathe: isWriting && !domain.note }" role="status">{{ sub }}</span>
          <Icon v-if="isWriting" class="rules breathe" name="scroll" />
        </template>
      </div>
    </div>
    <span v-if="isNaming && shape === 'row'" class="note" role="status">{{ chart.note }}</span>
    <span v-if="removeLabel && !isNaming" class="go">
      <Tooltip :label="removeLabel">
        <IconButton icon="x" :label="removeLabel" size="sm" @click.stop="emit('remove')" />
      </Tooltip>
    </span>
  </div>
</template>

<style scoped>
.opens {
  @apply size-full;
}

.card {
  @apply relative box-border size-full cursor-pointer overflow-hidden rounded-xl border border-transparent bg-surface-raised text-ink transition-[border-color,border-radius] duration-quick ease-out;
  --ink-fill: var(--surface);
}

.card[data-picked="true"] {
  @apply border-line-strong;
}

.card[data-twin="true"] {
  @apply border-ink;
}

.piece[data-naming="true"] .card {
  @apply cursor-default;
}

.piece:not([data-shape="big"]) .card {
  @apply rounded-lg;
}

.face,
.name,
.lead,
.sub {
  @apply absolute top-0 left-0 origin-top-left whitespace-nowrap transition-[translate,scale,opacity] duration-travel ease-in-out motion-reduce:transition-none;
}

.face {
  @apply translate-6;
}

.face[data-coming="true"] :deep(ink-avatar) {
  @apply invisible;
}

.seat {
  @apply block size-14 breathe rounded-full border-2 border-dashed border-line-strong;
}

.name {
  @apply flex translate-x-6 translate-y-28.75 scale-(--name) items-center gap-2 ink-text-title font-medium;
}

.name :deep(svg) {
  @apply flex-none text-ink-tertiary;
}

.word {
  @apply max-w-(--room) truncate transition-[max-width] duration-travel ease-in-out motion-reduce:transition-none;
}

.lead {
  @apply translate-x-6 translate-y-37.5 ink-text-body text-ink-secondary;
}

.lead[data-coming="true"] {
  @apply opacity-0;
}

.sub {
  @apply line-clamp-3 w-[calc(100%---spacing(12))] translate-x-6 translate-y-44.25 ink-text-small whitespace-normal text-ink-tertiary;
}

/* Its rules are being written for as long as this is here, and it gives its place to the button that removes the card. */
.rules {
  @apply absolute top-5 right-5 text-ink-tertiary;
}

.piece[data-shape="row"] .rules {
  @apply top-6 right-3;
}

.piece[data-shape="under"] .rules {
  @apply top-3 right-2.5;
}

.piece[data-shape="chip"] .rules {
  @apply hidden;
}

.piece:is(:hover, :focus-within) .rules {
  @apply invisible;
}

.naming {
  @apply absolute top-28.75 left-6 flex w-[calc(100%---spacing(12))] flex-col gap-1.5 ink-text-title text-2xl font-medium;
}

.piece[data-shape="row"] .face {
  @apply translate-4 scale-57;
}

.piece[data-shape="row"] .name {
  @apply translate-x-15 translate-y-3;
}

.piece[data-shape="row"] .lead {
  @apply translate-x-15 translate-y-8.25 scale-93;
}

.piece[data-shape="row"] .leads {
  @apply hidden;
}

.piece[data-shape="row"] .sub {
  @apply opacity-0;
}

.piece[data-shape="row"] .naming {
  @apply top-5 left-15 w-[calc(100%---spacing(18))] ink-text-body-lg font-medium;
}

.piece[data-shape="row"] .naming :deep(.note) {
  @apply hidden;
}

.piece[data-shape="under"] .face {
  @apply translate-2.5 scale-43;
}

.piece[data-shape="under"] .name {
  @apply translate-x-2.5 translate-y-9.5;
}

.piece[data-shape="under"] .lead {
  @apply translate-x-10 translate-y-3 scale-93;
}

.piece[data-shape="under"] .leads {
  @apply hidden;
}

.piece[data-shape="under"] .sub {
  @apply opacity-0;
}

.piece[data-shape="under"] .naming {
  @apply top-8 left-2.5 w-[calc(100%---spacing(5))] ink-text-body font-medium;
}

.piece[data-shape="under"] .naming :deep(.note) {
  @apply hidden;
}

.piece[data-shape="chip"] .face {
  @apply translate-2 scale-43;
}

.piece[data-shape="chip"] .name {
  @apply translate-x-10 translate-y-3;
}

.piece[data-shape="chip"] :is(.lead, .sub) {
  @apply opacity-0;
}

.note {
  @apply absolute inset-x-0 top-full pt-2 text-center ink-text-caption text-ink-secondary;
}

.go {
  @apply absolute top-3 right-3 z-1 opacity-0 transition-opacity duration-quick ease-out;
  --ink-fill: var(--surface);
}

.piece[data-shape="under"] .go {
  @apply top-1 right-1;
}

.piece:hover .go,
.piece:focus-within .go {
  @apply opacity-100;
}

/* The button takes the end of the line, so a long name ends before it. */
.piece[data-shape="row"]:is(:hover, :focus-within):has(.go) .word {
  @apply max-w-[calc(var(--room)-2.5rem)] duration-quick;
}
</style>

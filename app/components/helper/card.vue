<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { Helper } from "~~/shared/types/helper";
import { HelperSays } from "~/utils/helper/says";

const { at, helper, room } = defineProps<{
  /** When the message that carries it was sent. */
  at?: number;
  helper: Helper;
  room: string;
}>();
const emit = defineEmits<{ open: [] }>();

const helpers = $helper();
const card = useTemplateRef<HTMLElement>("card");
const face = useTemplateRef<HTMLElement>("face");
const { end, film, hasFace, isOpen } = useHelperParting({ at: () => at, card, face, helper: () => helper });

const isHome = computed(() => HelperJob.isHome(helper));
const isWaiting = computed(() => helpers.isWaiting(helper));
const state = computed(() => {
  if (isWaiting.value) return "needs";
  return HelperJob.isOpen(helper) ? "working" : "idle";
});
const ended = computed(() => {
  const { doneAt, startedAt } = helper;
  if (isHome.value || !doneAt) return HelperSays.homeOf(helper);
  return `${HelperSays.NAME} · Done in ${When.elapsed(Date.parse(doneAt) - Date.parse(startedAt))}`;
});
</script>

<template>
  <div ref="card" class="card" :data-open="isOpen">
    <button class="open plain-button focusable" type="button" @click="emit('open')">
      <span ref="face" class="face" :data-away="!hasFace" :data-helper="helper.id">
        <HelperFace :key="String(isHome)" :is-asleep="isHome" :size="22" :state="state" />
      </span>
      <span class="about">
        <span class="words">
          <span class="title">{{ helper.title }}</span>
          <span v-if="isWaiting" class="line">{{ HelperSays.WAITS }}</span>
          <span v-else-if="helper.phase === 'working'" class="line">
            {{ HelperSays.NAME }} · <HelperLine :helper="helper" />
          </span>
          <span v-else class="line">{{ ended }}</span>
        </span>
        <span v-if="!isWaiting" class="room">{{ room }}</span>
      </span>
      <Icon v-if="!isWaiting" class="turn" name="chevronRight" />
    </button>
    <HelperSendHome v-if="isWaiting" class="home" :helper="helper" />
    <HelperParting v-if="film" v-bind="film" @end="end" />
  </div>
</template>

<style scoped>
.card {
  @apply relative box-border flex h-16 w-full min-w-0 items-center text-ink;
}

/* It opens out of the face that lands in it. */
.card::before {
  @apply absolute inset-0 rounded-lg bg-(--ink-fill,var(--surface-raised)) content-[""];
  clip-path: circle(0 at --spacing(8) 50%);
  transition:
    clip-path var(--duration-travel) var(--ease-out),
    background-color var(--duration-quick) var(--ease-out);
}

.card[data-open="true"]::before {
  clip-path: circle(140% at --spacing(8) 50%);
}

.card:has(> .open:hover)::before {
  @apply bg-line;
}

.open {
  @apply relative box-border flex h-full min-w-0 flex-1 items-center gap-3 rounded-lg border-0 bg-transparent pr-3 pl-5 text-left text-ink;
}

.home {
  @apply relative mr-3 flex-none [--ink-fill:var(--helper-press,var(--surface-raised))];
}

.face {
  @apply relative grid size-5.5 flex-none place-items-center;
}

.face[data-away="true"] {
  @apply invisible;
}

/* A long job wraps the room out of sight, since the job is what tells two of them apart. */
.about {
  @apply relative flex h-10 min-w-0 flex-1 flex-wrap items-center gap-x-3 overflow-hidden;
}

.words {
  @apply flex h-10 max-w-full min-w-0 flex-auto flex-col justify-center;
}

.about,
.turn,
.home {
  @apply transition-opacity delay-150 duration-slow ease-out;
}

.card[data-open="false"] :is(.about, .turn, .home) {
  @apply opacity-0;
}

.title {
  @apply truncate ink-text-body-strong;
}

.line {
  @apply w-0 min-w-full truncate ink-text-small text-ink-secondary;
}

.room,
.turn {
  @apply relative flex-none ink-text-small text-ink-tertiary;
}

@media (prefers-reduced-motion: reduce) {
  .card::before {
    @apply transition-none;
  }
}
</style>

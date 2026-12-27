<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue";
import type { Helper } from "~~/shared/types/helper";
import { HelperSays } from "~/utils/helper/says";

const { at, helper } = defineProps<{
  at?: number;
  helper: Helper;
}>();
const emit = defineEmits<{ open: [] }>();

const helpers = $helper();
const sidecar = $sidecar();
const bubble = useTemplateRef<ComponentPublicInstance>("bubble");
const card = computed((): HTMLElement | undefined => bubble.value?.$el);
const face = useTemplateRef<HTMLElement>("face");
const { end, film, hasFace, isOpen } = useHelperParting({ at: () => at, card, face, helper: () => helper });

const room = computed(() => helper.project && Tasks.saidOf(sidecar.catalogue, helper.room));
const isHome = computed(() => HelperJob.isHome(helper));
const isWaiting = computed(() => helpers.isWaiting(helper));
const open = (): void => {
  end();
  emit("open");
};
const ended = computed(() => {
  const { doneAt, startedAt } = helper;
  if (isHome.value || !doneAt) return HelperSays.homeOf(helper);
  return `${HelperSays.NAME} · Done in ${When.elapsed(Date.parse(doneAt) - Date.parse(startedAt))}`;
});
</script>

<template>
  <ConversationBubble ref="bubble" :at="at" class="card" :data-open="isOpen" data-thread="card">
    <button class="open plain-button focusable" type="button" @click="open">
      <span ref="face" class="face" :data-away="!hasFace" :data-helper="helper.id" data-thread="face">
        <HelperFace
          :key="String(isHome)"
          :is-asleep="isHome"
          :is-of-chief="!helper.project"
          :size="22"
          :state="helpers.stateOf(helper)"
        />
      </span>
      <span class="about">
        <span class="words">
          <span class="title" data-thread="title">{{ helper.title }}</span>
          <span v-if="isWaiting" class="line">{{ HelperSays.WAITS }}</span>
          <span v-else-if="helper.phase === 'working'" class="line">
            {{ HelperSays.NAME }} ·
            <HelperLine :helper="helper" />
          </span>
          <span v-else class="line">{{ ended }}</span>
        </span>
        <span v-if="room && !isWaiting" class="room">{{ room }}</span>
      </span>
    </button>
    <HelperSendHome v-if="isWaiting" class="home" :helper="helper" />
    <HelperParting v-if="film" v-bind="film" :is-of-chief="!helper.project" @end="end" />
  </ConversationBubble>
</template>

<style scoped>
.card {
  @apply h-14 w-110 flex-row items-center bg-transparent p-0;
}

.card::before {
  @apply absolute inset-0 rounded-[inherit] content-[""];
  background-color: color-mix(in oklab, var(--ink-who, var(--surface-raised)) 20%, var(--surface-raised));
  clip-path: circle(0 at --spacing(7.5) 50%);
  transition:
    clip-path var(--duration-travel) var(--ease-out),
    background-color var(--duration-quick) var(--ease-out);
  @apply motion-reduce:transition-none;
}

.card[data-open="true"]::before {
  clip-path: circle(140% at --spacing(7.5) 50%);
}

.card:has(> .open:hover)::before {
  background-image: linear-gradient(color-mix(in srgb, var(--ink) 5%, transparent) 0 0);
}

.open {
  @apply relative box-border flex h-full min-w-0 flex-1 items-center gap-3 rounded-[inherit] border-0 bg-transparent px-4 text-left text-ink;
}

.card:has(.home) {
  @apply h-15;
}

.home {
  @apply relative mt-1.75 mr-3 flex-none self-start [--ink-fill:var(--helper-press,var(--surface-raised))];
}

.face {
  @apply relative grid size-7 flex-none place-items-center;
}

.face[data-away="true"] {
  @apply invisible;
}

.about {
  @apply relative flex h-10 min-w-0 flex-1 flex-wrap items-center gap-x-3 overflow-hidden;
}

.words {
  @apply flex h-10 max-w-full min-w-0 flex-auto flex-col justify-center;
}

.about,
.home,
.card :deep(.stamp) {
  @apply transition-opacity delay-150 duration-slow ease-out;
}

.card[data-open="false"] :is(.about, .home),
.card[data-open="false"] :deep(.stamp) {
  @apply opacity-0;
}

.title {
  @apply truncate ink-text-body-strong;
}

.line {
  @apply w-0 min-w-full truncate pr-(--stamp-width,0px) ink-text-small text-ink-secondary;
}

.room {
  @apply relative flex-none self-start ink-text-small text-ink-tertiary;
}
</style>

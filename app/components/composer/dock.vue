<script lang="ts" setup>
import { AgentAvatar, Composer, Tooltip } from "@cela/design";
import { HelperSays } from "~/utils/helper/says";

defineOptions({ inheritAttrs: false });

const { calls = false, leaves } = defineProps<{
  /** Offers ⌘K, which hands these same words' place to Chief of Staff. */
  calls?: boolean;
  /** What Esc closes, named in its button's tip. */
  leaves?: string;
}>();
const emit = defineEmits<{ leave: [] }>();

const chief = $chief();
const ask = computed(() => {
  if (chief.isUnseen) return `${ROLE_NAME.EA} answered`;
  return chief.isWaitedFor ? HelperSays.WAITS : `Ask ${ROLE_NAME.EA}`;
});
const shelf = useTemplateRef<HTMLElement>("shelf");
</script>

<template>
  <div class="dock" data-region="composer-dock">
    <Composer v-bind="$attrs">
      <template #tray>
        <slot name="tray" />
        <div ref="shelf" class="shelf" />
      </template>
      <template #start><slot name="start" /></template>
      <template #input><slot name="input" :shelf="shelf ?? undefined" /></template>
      <template #end>
        <slot name="plus" :shelf="shelf ?? undefined" />
        <Tooltip v-if="leaves" kbd="esc" :label="leaves">
          <button class="key plain-button focusable" :aria-label="leaves" type="button" @click="emit('leave')">
            <kbd class="ink-kbd">esc</kbd>
          </button>
        </Tooltip>
        <Tooltip v-else-if="calls" :kbd="chief.isUnseen || chief.isWaitedFor ? '⌘K' : undefined" :label="ask">
          <button class="call plain-button focusable" :aria-label="ask" type="button" @click="chief.call">
            <AgentAvatar v-if="chief.isUnseen" class="news" :size="22" v-bind="chief.face" />
            <HelperFace v-else-if="chief.isWaitedFor" class="news" is-of-chief :size="22" state="needs" />
            <kbd v-else class="ink-kbd">⌘K</kbd>
          </button>
        </Tooltip>
      </template>
    </Composer>
    <div class="foot">
      <span class="lead"><slot name="lead" :shelf="shelf ?? undefined" /></span>
      <slot name="foot" :shelf="shelf ?? undefined" />
    </div>
  </div>
</template>

<style scoped>
.dock {
  @apply relative mx-auto box-border w-full max-w-220 flex-none px-4 [--control-md:--spacing(9)];
}

/* What scrolls behind the prompt fades before it reaches it. */
.dock::before {
  @apply pointer-events-none absolute inset-x-0 bottom-full h-6 content-[""];
  background: linear-gradient(transparent, var(--surface));
}

.dock :deep(.ink-composer) {
  @apply relative max-w-none shadow-none;
}

.dock :deep(.ink-composer__start) {
  @apply size-9;
}

.dock :deep(.composer-input) {
  @apply flex-1 py-1.5;
}

/* Kept on every prompt, so the prompt stands at one height whether or not anything is under it. */
.foot {
  @apply flex h-9 items-center gap-1 px-3;
}

.lead {
  @apply mr-auto flex min-w-0 items-center gap-0.5;
}

.shelf:not(:empty) {
  @apply pb-1.5 [--ink-fill:var(--surface)];
}

.call,
.key {
  @apply grid h-9 w-12 flex-none place-items-center rounded-full border-0 bg-transparent p-0 text-ink-tertiary transition-colors duration-quick ease-out;
}

.key {
  @apply bg-surface text-ink;
}

.call:hover {
  @apply bg-surface text-ink;
}

.key:hover {
  @apply bg-line;
}

.news {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}
</style>

<script lang="ts" setup>
import { Voices, type VoicePick } from "~~/shared/utils/project";
import type { DraftTexts } from "~/utils/project";

const { isWriting, texts } = defineProps<{ isWriting: boolean; texts: DraftTexts }>();
const emit = defineEmits<{ pick: [voice: VoicePick["name"]] }>();

const takes = computed(() => DraftVoices.takesOf(texts));
</script>

<template>
  <div class="takes" :data-tight="takes.length > Voices.NAMES.length" role="group" aria-label="How they could text">
    <button
      v-for="(one, at) in takes"
      :key="at"
      class="take plain-button"
      :aria-pressed="one.isOn"
      :style="{ '--up': takes.length - 1 - at }"
      type="button"
      @click.stop="emit('pick', one.name)"
      @mousedown.prevent
    >
      <span class="label">{{ one.label }}</span>
      <span class="words"
        ><ProjectDots v-if="isWriting && one.isOn" /><template v-else>{{ one.line }}</template></span
      >
    </button>
  </div>
</template>

<style scoped>
/* Over the middle of the lead, or as near to it as the sides of the stage let it. */
.takes {
  --side: --spacing(8);

  @apply absolute bottom-20 left-0 grid w-max max-w-150 translate-x-[clamp(calc(var(--side)-var(--x)),-50%,calc(var(--w)-var(--side)-var(--x)-100%))] grid-cols-[minmax(--spacing(24.5),max-content)_auto] gap-y-1.5;
}

/* The names stand in one column, as wide as the longest, and only what is drawn takes the pointer. */
.take {
  @apply pointer-events-none col-span-2 grid grid-cols-subgrid border-0 bg-transparent p-0 text-left outline-none;
  animation: take var(--duration-arrive) var(--ease-out) calc(var(--up) * 40ms + 120ms) backwards;
}

@keyframes take {
  from {
    translate: 0 --spacing(10);
    scale: 0.8;
    opacity: 0;
  }
}

.label {
  @apply pointer-events-auto flex items-center justify-end pr-3.5 ink-text-body-lg whitespace-nowrap text-ink-tertiary transition-colors duration-quick ease-out;
}

.words {
  @apply pointer-events-auto justify-self-start rounded-bubble bg-surface-raised px-4.5 py-3 ink-text-heading font-normal text-pretty text-ink transition-colors duration-base ease-out;
}

.takes[data-tight="true"] {
  @apply gap-y-1;
}

.takes[data-tight="true"] .words {
  @apply py-2;
}

.take:focus-visible .words {
  @apply outline-2 outline-offset-2 outline-focus-ring;
}

.take:hover .label,
.take[aria-pressed="true"] .label {
  @apply text-ink;
}

.take[aria-pressed="true"] .label {
  @apply font-medium;
}

.take:hover .words {
  @apply bg-line;
}

.take[aria-pressed="true"] .words {
  @apply bg-(--who) text-on-invert;
}

@media (prefers-reduced-motion: reduce) {
  .take {
    @apply animate-none;
  }
}
</style>

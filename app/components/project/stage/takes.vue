<script lang="ts" setup>
import type { VoicePick } from "~~/shared/utils/project";
import type { DraftTexts } from "~/utils/project";

const { isWriting, texts } = defineProps<{ isWriting: boolean; texts: DraftTexts }>();
const emit = defineEmits<{ pick: [voice: VoicePick["name"]] }>();

const takes = computed(() => DraftVoices.takesOf(texts));
</script>

<template>
  <div class="takes" role="group" aria-label="How they could text">
    <button
      v-for="(one, at) in takes"
      :key="at"
      class="take plain-button focusable"
      :aria-pressed="one.isOn"
      :style="{ '--up': takes.length - 1 - at }"
      type="button"
      @click.stop="emit('pick', one.name)"
    >
      <span class="label">{{ one.label }}</span>
      <span class="words"
        ><ProjectDots v-if="isWriting && one.isOn" /><template v-else>{{ one.line }}</template></span
      >
    </button>
  </div>
</template>

<style scoped>
.takes {
  @apply absolute bottom-14.5 -left-75 flex w-150 flex-col gap-1.5;
}

.take {
  @apply grid max-w-full grid-cols-[84px_auto] items-center gap-3.5 self-start border-0 bg-transparent p-0 text-left;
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
  @apply text-right ink-text-body-lg whitespace-nowrap text-ink-tertiary transition-colors duration-quick ease-out;
}

.words {
  @apply rounded-bubble bg-surface-raised px-4.5 py-3 ink-text-heading font-normal text-pretty text-ink transition-colors duration-base ease-out;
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

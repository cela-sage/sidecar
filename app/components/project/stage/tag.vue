<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { DraftDomain } from "~/utils/project";

const { domain } = defineProps<{ domain: DraftDomain }>();

const { flow } = $project();
</script>

<template>
  <span class="tag" data-leaves>
    <b class="who">{{ domain.lead }}</b>
    <span class="what">{{ domain.name }}</span>
    <span v-if="flow.step === 'chart'" class="covers">{{ domain.note }}</span>
    <span v-if="flow.step === 'voices' && domain.texts" class="voice">
      {{ DraftVoices.labelOf(domain.texts) }}
      <Icon class="opens" name="chevronDown" :size="14" />
    </span>
  </span>
</template>

<style scoped>
.tag {
  @apply pointer-events-none mt-2.5 flex w-full flex-col items-center text-center transition-opacity duration-base ease-out;
}

.lead[data-step="chart"] .tag {
  @apply mt-3.75;
}

.lead[data-ruling="true"] .tag {
  @apply opacity-0;
}

.who {
  @apply text-xl leading-7 font-medium tracking-tight whitespace-nowrap text-ink;
}

.what {
  @apply ink-text-body-lg leading-5.5 whitespace-nowrap text-ink-secondary;
}

.covers {
  @apply mt-0.5 line-clamp-2 ink-text-body-lg leading-5.5 text-balance text-ink-tertiary;
}

.voice {
  @apply mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-raised pr-2.5 pl-3.5 ink-text-body-lg font-medium whitespace-nowrap text-ink transition-[background-color,color,opacity] duration-quick ease-out;
}

.opens {
  @apply text-ink-tertiary;
}

/* All its voices are over it already. */
.lead[data-open="true"] .voice {
  @apply opacity-0;
}

.lead[data-aside="true"] .voice {
  @apply bg-transparent p-0 text-ink-secondary;
}

.lead[data-aside="true"] .opens {
  @apply hidden;
}

.lead[data-tight="true"] :is(.what, .voice) {
  @apply hidden;
}

.lead[data-tight="true"] .who {
  @apply w-full truncate ink-text-body-lg;
}

.press:hover .voice {
  @apply bg-line;
}

.lead[data-aside="true"] .press:hover .voice {
  @apply bg-transparent text-ink;
}

.lead[data-filming="domains"] .tag {
  animation: show var(--duration-arrive) var(--ease-out) calc(var(--n) * 50ms + 1150ms) backwards;
}

.lead[data-filming="create"] .tag {
  animation: show var(--duration-arrive) var(--ease-out) calc(var(--n) * 60ms + 1700ms) backwards;
}

.lead[data-coming="true"] .tag {
  animation: show var(--duration-arrive) var(--ease-out) 720ms backwards;
}

@keyframes show {
  from {
    translate: 0 --spacing(2);
    opacity: 0;
  }
}
</style>

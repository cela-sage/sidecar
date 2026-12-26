<script lang="ts" setup>
import { ErrorLine } from "@cela/design";

interface Wearer {
  key: string;
  name: string;
}

defineProps<{
  failure?: string;
  label: string;
  /** What is picked, or what a press would pick. */
  line: string;
  /** Who and what takes the color, the largest first. */
  wearers: Wearer[];
}>();

defineSlots<{
  default: () => VNode[];
  wearer: (props: { at: number }) => VNode[];
}>();
</script>

<template>
  <section class="card" :aria-label="label">
    <div class="wearers">
      <div v-for="(one, at) in wearers" :key="one.key" class="wearer">
        <slot :at="at" name="wearer" />
        <span class="name">{{ one.name }}</span>
      </div>
    </div>
    <slot />
    <ErrorLine v-if="failure" :text="failure" />
    <p v-else class="line" aria-live="polite">{{ line }}</p>
  </section>
</template>

<style scoped>
/* A chat inside a prompt has one shade for what is raised, so the controls are tinted over the card's own. */
.card {
  --ink-fill: color-mix(in oklab, var(--ink) 6%, transparent);

  @apply box-border flex w-full flex-col gap-4 rounded-lg bg-surface p-4;
}

.wearers {
  @apply flex min-h-24 items-end gap-4 pt-3;
}

.wearer {
  @apply flex min-w-0 flex-col items-center gap-2;
}

.name {
  @apply max-w-full truncate ink-text-small text-ink-secondary;
}

.wearer:first-child .name {
  @apply text-ink;
}

.line {
  @apply ink-text-small text-ink-secondary;
}
</style>

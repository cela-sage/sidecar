<script lang="ts" setup>
import { useElementHover, useFocusWithin } from "@vueuse/core";

const { label } = defineProps<{ label: string }>();
defineEmits<{ hide: [] }>();

const END = '[data-fold="head"], [data-fold="turn"], [data-fold="end"]';

const root = useTemplateRef<HTMLElement>("root");
const head = computed(() => root.value?.parentElement ?? undefined);
const isOver = useElementHover(head);
const { focused } = useFocusWithin(head);
const reach = ref(0);
const isShown = computed(() => isOver.value || focused.value);

// The blocks of a turn are siblings of its message, so how far the bracket runs is read off the page when it is wanted.
const reachOf = (first: HTMLElement): number => {
  let last: Element = first;
  for (let next = first.nextElementSibling; next && !next.matches(END); next = next.nextElementSibling) last = next;
  return last.getBoundingClientRect().bottom - first.getBoundingClientRect().top;
};

watch(isShown, (now) => {
  if (now && head.value) reach.value = reachOf(head.value);
});
</script>

<template>
  <span ref="root" class="fold-turn" :data-shown="isShown" :style="{ '--fold-reach': `${reach}px` }">
    <FoldHandle :label="label" @hide="$emit('hide')" />
    <span class="bracket" aria-hidden="true" />
  </span>
</template>

<style scoped>
.fold-turn {
  @apply pointer-events-none absolute top-0 left-0 size-0;
  --fold-top: --spacing(2);
}

.fold-turn :deep(.fold-handle) {
  @apply pointer-events-auto;
}

.bracket {
  @apply absolute top-10.5 -left-3.75 w-0.5 rounded-xs bg-border-strong opacity-0 transition-opacity duration-(--duration-press) ease-out;
  height: max(0px, calc(var(--fold-reach) - --spacing(10.5)));
}

.fold-turn[data-shown="true"] .bracket,
.fold-turn[data-shown="true"] :deep(.fold-handle) {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .bracket {
    @apply transition-none;
  }
}
</style>

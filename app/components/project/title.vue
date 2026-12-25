<script lang="ts" setup>
const { at = 0, text } = defineProps<{ text: string; at?: number }>();

const words = computed(() => text.split(" "));
const opened = performance.now();
const rolls = ref(new Map<number, number>());

const cueOf = (index: number): number => at + index * 0.05;

// A word that changes before its moment is only written anew, and one the user has seen rolls over to the next.
watch(words, (now, was) => {
  const past = (performance.now() - opened) / 1000;
  for (const [index, word] of now.entries())
    if (word !== was[index] && cueOf(index) <= past) rolls.value.set(index, (rolls.value.get(index) ?? 0) + 1);
});

// It rolls over in its place, and the line makes room for it.
const roll = (el: Element): void => {
  const mask = el.parentElement;
  const was = mask?.querySelector<HTMLElement>(".roll-leave-active");
  if (!mask || !was || !(el instanceof HTMLElement) || Motion.isReduced()) return;
  mask.animate([{ width: `${was.offsetWidth}px` }, { width: `${el.offsetWidth}px` }], {
    duration: Motion.duration("arrive"),
    easing: Motion.ease("out"),
  });
};
</script>

<template>
  <h1 class="title ink-kinetic" :aria-label="text" :style="{ '--chars': text.length }" aria-live="polite">
    <span v-for="(word, index) in words" :key="index" class="mask ink-kinetic__mask" aria-hidden="true">
      <Transition name="roll" @enter="roll">
        <span :key="rolls.get(index) ?? 0" class="word">
          <span class="ink-cue ink-rise" :style="{ '--at': rolls.has(index) ? -1 : cueOf(index), '--for': 0.7 }">
            {{ word }}
          </span>
        </span>
      </Transition>
    </span>
  </h1>
</template>

<style scoped>
.title {
  @apply m-0 text-center ink-text-display-xl text-[min(4rem,calc((var(--flow)-3rem)/(var(--chars)*0.5)))] font-medium whitespace-nowrap;
}

.mask {
  @apply relative;
}

.mask + .mask {
  @apply ml-[0.215em];
}

.word {
  @apply inline-block;
}

.roll-enter-active,
.roll-leave-active {
  @apply transition-[translate] duration-arrive ease-out motion-reduce:transition-none;
}

.roll-leave-active {
  @apply absolute top-0 left-0;
}

.roll-enter-from {
  translate: 0 115%;
}

.roll-leave-to {
  translate: 0 -115%;
}
</style>

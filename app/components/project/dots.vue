<template>
  <span class="dots" aria-label="Typing" role="img"><i v-for="at in 3" :key="at" :style="{ '--n': at - 1 }" /></span>
</template>

<style scoped>
.dots {
  @apply inline-flex h-[1lh] items-center gap-1 align-top;
}

.dots > i {
  @apply size-2 rounded-full bg-current;
  animation: dot 1100ms var(--ease-in-out) calc(var(--n) * 140ms) infinite backwards;
}

@keyframes dot {
  0%,
  60%,
  100% {
    opacity: 0.35;
  }

  30% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dots > i {
    @apply animate-none;
  }
}
</style>

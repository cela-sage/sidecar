<template>
  <Transition name="fold"><slot /></Transition>
</template>

<style scoped>
:slotted(.fold-leave-active) {
  @apply overflow-hidden transition-[height,margin,opacity] duration-base ease-out;
  interpolate-size: allow-keywords;
}

:slotted(.fold-leave-to) {
  @apply my-0 h-0 opacity-0;
}
</style>

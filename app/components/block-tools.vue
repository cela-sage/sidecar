<template>
  <div class="tools"><slot /></div>
</template>

<style scoped>
.tools {
  @apply absolute top-1.5 right-1.5 z-1 flex gap-0.5 rounded-lg border border-border bg-raised p-0.5 opacity-0 shadow-sm transition-opacity duration-(--duration-fast) ease-out group-focus-within/block:opacity-100 group-hover/block:opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .tools {
    @apply transition-none;
  }
}
</style>

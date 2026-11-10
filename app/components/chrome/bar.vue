<template>
  <header class="bar" aria-label="This item" data-region="item-bar" role="toolbar">
    <div class="title"><slot name="title" /></div>
    <SearchBar class="centre" />
    <div class="tools"><slot /></div>
  </header>
</template>

<style scoped>
.bar {
  @apply grid h-11 flex-none grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 border-b border-b-border bg-raised pr-2.5 pl-3;
}

/* Never :global() here: Vue's scoped compiler keeps only what is inside it, which made the whole shell the drag region. */
.shell[data-drags="true"] .bar {
  app-region: drag;
}

.shell[data-drags="true"] .centre,
.shell[data-drags="true"] .tools > *,
.shell[data-drags="true"] .title :deep([data-tip]) {
  app-region: no-drag;
}

.title {
  @apply flex min-w-4 items-center;
}

.tools {
  @apply flex min-w-0 items-center justify-end gap-1.5;
}
</style>

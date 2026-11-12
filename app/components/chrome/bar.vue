<template>
  <header class="bar" aria-label="Window and this item" data-region="item-bar" role="toolbar">
    <div class="lead">
      <ChromeWindowRow class="window" />
      <ChromeShellProject />
      <ChromeShellRepo />
      <div class="title"><slot name="title" /></div>
    </div>
    <SearchBar class="centre" />
    <div class="tools">
      <slot />
      <ChromeTools />
    </div>
  </header>
</template>

<style scoped>
.bar {
  @apply col-span-full grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 pr-3;
}

/* Never :global() here: Vue's scoped compiler keeps only what is inside it, which made the whole shell the drag region. */
.shell[data-drags="true"] .bar {
  app-region: drag;
}

.shell[data-drags="true"] .centre,
.shell[data-drags="true"] .tools > *,
.shell[data-drags="true"] .lead :deep(.chip),
.shell[data-drags="true"] .title :deep([data-tip]) {
  app-region: no-drag;
}

.lead {
  @apply flex min-w-0 items-center gap-1;
}

.window {
  @apply flex-none pr-0;
}

.window :deep(.spacer) {
  @apply hidden;
}

.title {
  @apply flex min-w-4 items-center;
}

.tools {
  @apply flex min-w-0 items-center justify-end gap-1.5;
}
</style>

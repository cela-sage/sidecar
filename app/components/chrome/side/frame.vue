<template>
  <aside class="frame" aria-label="Every team and conversation" data-region="workspace-tree">
    <ChromeSide />
  </aside>
</template>

<style scoped>
.frame {
  @apply absolute inset-y-0 left-0 z-24 col-start-1 col-end-2 row-start-1 row-end-3 flex min-h-0 w-[min(var(--side-w),100%)] flex-col overflow-hidden bg-canvas transition-[width,box-shadow] duration-base ease-out motion-reduce:transition-none;
}

.shell[data-narrow="true"] .frame:is(:hover, :has(:focus-visible), :has([aria-expanded="true"][aria-haspopup])) {
  @apply w-(--side-open) shadow-float delay-150;
}
</style>

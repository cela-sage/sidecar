<template>
  <main class="stage" data-region="reconnecting" role="alert">
    <div class="lead">
      <h1 class="title">Reconnecting</h1>
      <p class="hint">
        Sidecar's server isn't answering, so this keeps trying. If it stays like this, run <code>sidecar</code> in a
        terminal.
      </p>
    </div>
  </main>
</template>

<style scoped>
.stage {
  @apply absolute inset-0 grid place-items-center p-(--gutter);
}

.lead {
  @apply flex max-w-110 flex-col gap-2 text-center;
}

.title {
  @apply m-0 ink-breathe ink-text-title font-medium text-ink;
}

.hint {
  @apply m-0 ink-text-body text-pretty text-ink-secondary;
}

code {
  @apply rounded-sm bg-surface-raised px-1.5 py-px ink-text-caption font-mono text-ink;
}
</style>

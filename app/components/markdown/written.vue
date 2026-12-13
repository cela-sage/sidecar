<template>
  <div class="written"><slot /></div>
</template>

<style scoped>
.written {
  @apply m-0 mb-[1lh] rounded-lg bg-surface-raised px-3 py-2.5 ink-text-caption font-mono whitespace-pre-wrap text-ink-secondary;
}
</style>

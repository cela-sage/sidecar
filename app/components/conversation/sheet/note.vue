<template>
  <div class="note" role="status"><slot /></div>
</template>

<style scoped>
.note {
  @apply flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center ink-text-small text-pretty text-ink-secondary;
}
</style>

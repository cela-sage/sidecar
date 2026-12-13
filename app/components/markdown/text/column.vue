<template>
  <div class="column"><slot /></div>
</template>

<style scoped>
.column {
  @apply min-w-0 rounded-md bg-surface-raised px-3 py-2.5;
}

.column :deep(> :last-child) {
  @apply mb-0;
}
</style>

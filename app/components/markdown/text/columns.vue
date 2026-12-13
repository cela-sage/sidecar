<template>
  <div class="columns"><slot /></div>
</template>

<style scoped>
.columns {
  @apply mb-[1lh] grid auto-cols-fr grid-flow-col gap-3;
}
</style>

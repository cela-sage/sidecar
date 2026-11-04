<template>
  <div class="body"><slot /></div>
</template>

<style scoped>
.body {
  @apply min-h-0 flex-1 overflow-y-auto px-2 pt-1 pb-2;
}
</style>

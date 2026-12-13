<script lang="ts" setup>
import { Icon } from "@cela/design";

const { title } = defineProps<{ title: string }>();
</script>

<template>
  <details class="toggle">
    <summary class="row">
      <Icon class="chev" name="chevronRight" :size="14" />
      <span>{{ title }}</span>
    </summary>
    <div class="inside"><slot /></div>
  </details>
</template>

<style scoped>
.toggle {
  @apply mb-[1lh];
}

.row {
  @apply flex cursor-pointer list-none items-center gap-1.5 text-ink;
}

.row::-webkit-details-marker {
  @apply hidden;
}

.chev {
  @apply text-ink-tertiary transition-transform duration-quick ease-out;
}

.toggle[open] .chev {
  @apply rotate-90;
}

.inside {
  @apply mt-1.5 pl-5;
}
</style>

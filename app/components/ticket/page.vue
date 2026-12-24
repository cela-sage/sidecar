<script lang="ts" setup>
import { Icon } from "@cela/design";

const { slug } = defineProps<{ slug: string }>();

const ticket = $ticket();
const isOpen = computed(() => ticket.beside === slug);
</script>

<template>
  <button
    class="page plain-button focusable"
    :aria-expanded="isOpen"
    type="button"
    @click="ticket.beside = isOpen ? undefined : slug"
  >
    <Icon name="fileText" />
    Description
  </button>
</template>

<style scoped>
.page {
  @apply inline-flex h-10 items-center gap-2 self-start rounded-lg bg-surface-raised px-3 ink-text-body text-ink-secondary transition-colors duration-quick ease-out;
}

.page:hover,
.page[aria-expanded="true"] {
  @apply bg-line text-ink;
}
</style>

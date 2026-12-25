<script lang="ts" setup>
import { Icon } from "@cela/design";

const { label } = defineProps<{ label: string }>();
const isOpen = defineModel<boolean>("open", { default: false });
</script>

<template>
  <button class="reveal plain-button focusable" type="button" :aria-expanded="isOpen" @click="isOpen = !isOpen">
    {{ label }}
    <Icon class="chevron" name="chevronDown" />
  </button>
</template>

<style scoped>
.reveal {
  @apply -ml-2.5 inline-flex h-7 w-fit flex-none items-center gap-1 rounded-full border-0 bg-transparent pr-2 pl-2.5 ink-text-body text-ink-secondary transition-colors duration-quick ease-out;
}

.reveal:hover {
  @apply bg-surface text-ink;
}

.chevron {
  @apply text-ink-tertiary transition-transform duration-slow ease-out;
}

.reveal[aria-expanded="true"] .chevron {
  @apply rotate-180;
}
</style>

<script lang="ts" setup>
import { CutText, Icon } from "@cela/design";

const { hasMenu = true, name } = defineProps<{ hasMenu?: boolean; name: string }>();

const isOpen = ref(false);
</script>

<template>
  <div class="what">
    <Popover v-if="hasMenu" v-model:open="isOpen" align="start" placement="bottom" width="w-88">
      <template #trigger>
        <button
          class="pill plain-button focusable"
          aria-haspopup="menu"
          :aria-expanded="isOpen"
          data-region="pane-name"
          type="button"
        >
          <slot name="icon" />
          <CutText class="name" :text="name" />
          <Icon class="turn" name="chevronDown" :size="14" />
        </button>
      </template>
      <template #default="{ close }"><slot name="menu" :close="close" /></template>
    </Popover>
    <span v-else class="pill" data-region="pane-name">
      <slot name="icon" />
      <CutText class="name" :text="name" />
    </span>
  </div>
</template>

<style scoped>
.what {
  @apply flex min-w-0 shrink;
}

/* Ink wraps a popover's trigger in a span, and that span is what has to give way beside the actions. */
.what > :deep(.ink-popover__trigger) {
  @apply min-w-0 shrink;
}

.pill {
  @apply flex h-10 max-w-full min-w-0 items-center gap-2 rounded-full border-0 bg-surface-raised px-3.5 text-left text-ink;
}

button.pill {
  @apply transition-colors duration-quick ease-out hover:bg-line;
}

.pill[aria-expanded="true"] {
  @apply bg-line;
}

.name {
  @apply ink-text-body-strong;
}

.pill :deep(svg) {
  @apply flex-none text-ink-secondary;
}
</style>

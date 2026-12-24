<script lang="ts" setup>
const { isFront = false, name } = defineProps<{ isFront?: boolean; name: string }>();
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <div class="place" role="treeitem" :data-front="isFront">
    <button class="open plain-button focusable" type="button" @click="emit('open')">
      <span class="lead" aria-hidden="true"><slot name="lead" /></span>
      <span class="name">{{ name }}</span>
    </button>
    <slot />
  </div>
</template>

<style scoped>
.place {
  @apply relative flex min-h-9 flex-none items-center gap-2.5 rounded-md px-2 text-ink-secondary transition-colors duration-quick ease-out;
}

.place:is(:hover, [data-front="true"]) {
  @apply bg-surface-raised text-ink;
}

.open {
  @apply flex min-w-0 flex-1 items-center gap-2.5 self-stretch border-0 bg-transparent p-0 text-left text-inherit;
}

.lead {
  @apply grid size-7 flex-none place-items-center text-ink-tertiary;
}

.name {
  @apply min-w-0 flex-1 truncate ink-text-body;
}

@container side (max-width: 9rem) {
  .place {
    @apply pl-4;
  }

  .name {
    @apply hidden;
  }
}
</style>

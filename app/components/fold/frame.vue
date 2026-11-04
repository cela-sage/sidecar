<script lang="ts" setup>
const { label } = defineProps<{ label: string }>();
defineEmits<{ hide: [] }>();
</script>

<template>
  <div class="fold-frame">
    <FoldHandle :label="label" @hide="$emit('hide')" />
    <span class="bracket" aria-hidden="true" />
    <div class="fold-body"><slot /></div>
  </div>
</template>

<style scoped>
.fold-frame {
  @apply relative;
}

.bracket {
  @apply pointer-events-none absolute top-6.5 bottom-0 -left-3.75 w-0.5 rounded-xs bg-border-strong opacity-0 transition-opacity duration-(--duration-press) ease-out;
}

/* Only the innermost frame under the pointer shows its handle, so a paragraph in a section does not draw two. */
@media (hover: hover) and (pointer: fine) {
  .fold-frame:hover:not(:has(.fold-frame:hover)) > .bracket,
  .fold-frame:hover:not(:has(.fold-frame:hover)) > .fold-handle {
    @apply opacity-100;
  }
}

.fold-frame:has(> .fold-handle:focus-visible) > .bracket {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .bracket {
    @apply transition-none;
  }
}
</style>

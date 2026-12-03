<script lang="ts" setup>
const { title } = defineProps<{ title: string }>();
</script>

<template>
  <div class="head" data-region="artifact-head">
    <div class="pill what" data-region="artifact-title">
      <span class="title">{{ title }}</span>
    </div>
  </div>
</template>

<style scoped>
/* The island row anchors this; shrinking is what keeps a long title off the cell
   to its right instead of running underneath it. */
.head {
  @apply flex min-w-0 flex-initial items-center gap-2;
}

.pill {
  @apply island-row gap-2.5 rounded-full bg-surface-raised px-3.5 shadow-float;
}

.what {
  @apply min-w-0 flex-initial overflow-hidden;
}

.title {
  @apply min-w-0 truncate ink-text-subheading font-medium text-ink;
}
</style>

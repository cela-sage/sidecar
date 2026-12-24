<script lang="ts" setup>
const { detail, name } = defineProps<{ detail?: string; name: string }>();
</script>

<template>
  <div class="setting" role="group" :aria-label="name">
    <span class="about">
      <span>{{ name }}</span>
      <span v-if="detail" class="detail">{{ detail }}</span>
    </span>
    <slot />
  </div>
</template>

<style scoped>
.setting {
  @apply flex min-h-15 items-center justify-between gap-4 ink-text-body-lg text-ink;
}

.about {
  @apply flex min-w-0 flex-col;
}

.detail {
  @apply ink-text-small text-ink-tertiary tabular-nums;
}
</style>

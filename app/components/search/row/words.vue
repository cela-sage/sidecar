<script lang="ts" setup>
const { domain, name, where } = defineProps<{ domain?: string; name: string; where?: string }>();

defineSlots<{ default?: () => unknown; lead: () => unknown; tag?: () => unknown; tail?: () => unknown }>();
</script>

<template>
  <slot name="lead" />
  <span class="name">
    {{ name }}
    <span v-if="domain" class="domain">{{ domain }}</span>
  </span>
  <slot name="tag" />
  <span class="line"><slot /></span>
  <slot name="tail" />
  <span v-if="where" class="where">{{ where }}</span>
</template>

<style scoped>
.name {
  @apply flex-none ink-text-body font-medium tracking-tight whitespace-nowrap;
}

.domain {
  @apply font-normal text-ink-secondary;
}

.line {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.where {
  @apply flex-none ink-text-meta font-medium tracking-widest text-ink-tertiary;
}
</style>

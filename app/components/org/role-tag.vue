<script lang="ts" setup>
import type { Role } from "~~/shared/types/task";

const { role } = defineProps<{ role?: Role }>();

const tag = computed(() => Titles.tagOf(role));
</script>

<template>
  <span v-if="tag" class="role-tag">{{ tag }}</span>
</template>

<style scoped>
.role-tag {
  @apply flex-none rounded-sm border border-line-strong px-1 ink-text-meta text-ink-secondary;
}
</style>

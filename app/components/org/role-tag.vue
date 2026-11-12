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
  @apply flex-none rounded-sm border border-border-strong px-1 typo-mono-micro text-muted;
}
</style>

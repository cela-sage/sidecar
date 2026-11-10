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
  @apply flex-none rounded-sm bg-sunken px-1.25 py-px typo-mono-pico font-semibold tracking-wide text-muted;
}
</style>

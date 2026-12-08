<script lang="ts" setup>
import type { Role } from "~~/shared/types/task";

const { role } = defineProps<{ role?: Role }>();

const tag = computed(() => Titles.tagOf(role));
</script>

<template>
  <span v-if="tag" class="role-tag" :data-lead="role !== 'IC'">{{ tag }}</span>
</template>

<style scoped>
/* A lead's tag reads in ink and a contributor's steps back, so rank shows before the name is read. */
.role-tag {
  @apply flex-none rounded-sm border border-line-strong px-1 ink-text-meta text-ink-tertiary;
}

.role-tag[data-lead="true"] {
  @apply border-ink-tertiary text-ink;
}
</style>

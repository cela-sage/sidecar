<script lang="ts" setup>
import type { Role } from "~~/shared/types/task";

const { role } = defineProps<{ role?: Role }>();

const tag = computed(() => Seated.tagOf(role));
</script>

<template>
  <span v-if="tag" class="ink-org__tag">{{ tag }}</span>
</template>

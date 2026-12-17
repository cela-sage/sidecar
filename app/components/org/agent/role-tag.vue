<script lang="ts" setup>
import type { Role } from "~~/shared/types/workstream/state";

const { role } = defineProps<{ role?: Role }>();

const tag = computed(() => Seated.tagOf(role));
</script>

<template>
  <span v-if="tag" class="ink-org__tag">{{ tag }}</span>
</template>

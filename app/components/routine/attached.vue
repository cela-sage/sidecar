<script lang="ts" setup>
const { ids } = defineProps<{ ids: string[] }>();

const book = $routine();
const alone = computed(() => (ids.length === 1 ? ids.find((id) => book.of(id)) : undefined));
</script>

<template>
  <RoutineCard v-if="alone" :id="alone" />
  <RoutineTable v-else-if="book.isLoaded" :ids="ids" />
</template>

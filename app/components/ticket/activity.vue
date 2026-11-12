<script lang="ts" setup>
const ticket = $ticket();

const rows = computed(() => Timeline.rows(ticket.entries));
</script>

<template>
  <section class="activity" aria-label="Activity on this ticket">
    <UiStateMessage v-if="!rows.length" align="center">Nothing has happened on this ticket yet.</UiStateMessage>
    <TaskHistoryRow v-for="row in rows" :key="row.key" :row="row" />
  </section>
</template>

<style scoped>
.activity {
  @apply mx-auto flex w-full max-w-190 flex-col gap-0.5 px-4 py-4;
}
</style>

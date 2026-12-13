<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";

const { id } = defineProps<{ id: string }>();

const sc = useSidecar();
const nav = $nav();

const meta = computed(() =>
  sc.catalogue.value
    .filter(TicketBoard.isTicket)
    .find((one) =>
      [one.slug, one.task.id, ...(one.task.was ?? [])].some((name) => name?.toLowerCase() === id.toLowerCase()),
    ),
);
</script>

<template>
  <div v-if="meta" class="card">
    <TicketBoardCard :meta="meta" @open="nav.go({ kind: 'ticket', slug: meta.slug })" />
  </div>
  <p v-else>{{ id }}</p>
</template>

<style scoped>
.card {
  @apply mb-[1lh] max-w-sm;
}
</style>

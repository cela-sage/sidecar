<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";

const { id } = defineProps<{ id: string }>();

const sc = useSidecar();
const nav = $nav();

const meta = computed(() => TicketBoard.named(sc.catalogue.value, id));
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

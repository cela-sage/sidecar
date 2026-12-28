<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";

const { id } = defineProps<{ id: string }>();

const sidecar = $sidecar();
const nav = $nav();
const isFramed = inject(ProseKeys.framed, false);
const place = useFramePlace();

const meta = computed(() => TicketBoard.named(sidecar.catalogue, id));
</script>

<template>
  <ConversationAttachedTicket v-if="meta && isFramed" v-bind="place" :id="id" />
  <div v-else-if="meta" class="card">
    <TicketBoardCard :meta="meta" @open="nav.go({ kind: 'ticket', slug: meta.slug })" />
  </div>
  <p v-else>{{ id }}</p>
</template>

<style scoped>
.card {
  @apply mb-[1lh] max-w-sm;
}
</style>

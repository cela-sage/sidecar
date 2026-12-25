<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import { TicketFace } from "~/utils/ticket/owner";

const { id } = defineProps<{ id: string }>();

const sidecar = $sidecar();
const nav = $nav();
const meta = computed(() => TicketBoard.named(sidecar.catalogue, id));
const owner = computed(() => meta.value && TicketFace.of(meta.value.task, sidecar.sessions));
</script>

<template>
  <ConversationAttachedRow
    v-if="meta && owner"
    :detail="TicketBoard.standingOf(meta.task)"
    :title="meta.title"
    @open="nav.go({ kind: 'ticket', slug: meta.slug })"
  >
    <ChannelFace look="plain" :size="28" :speaker="owner" />
  </ConversationAttachedRow>
</template>

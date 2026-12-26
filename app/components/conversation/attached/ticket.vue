<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import { TicketFace } from "~/utils/ticket/owner";

const { id } = defineProps<{ id: string }>();

const sidecar = $sidecar();
const nav = $nav();
const meta = computed(() => TicketBoard.named(sidecar.catalogue, id));
const { lead: projectLead } = $project();
const owner = computed(
  () => meta.value && TicketFace.of({ lead: projectLead.look, sessions: sidecar.sessions, task: meta.value.task }),
);
</script>

<template>
  <ConversationAttachedRow
    v-if="meta && owner"
    :detail="TicketBoard.standingOf(meta.task)"
    :title="meta.title"
    @open="nav.go({ kind: 'ticket', slug: meta.slug })"
  >
    <ChannelFace :size="28" :speaker="owner" />
  </ConversationAttachedRow>
</template>

<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import { TicketFace } from "~/utils/ticket/owner";

const { detail, id } = defineProps<{ detail?: string; id: string }>();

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
    :detail="detail ?? TicketBoard.standingOf(meta.task)"
    has-face
    :title="meta.title"
    @open="nav.go({ kind: 'ticket', slug: meta.slug })"
  >
    <ChannelFace :size="28" :speaker="owner" />
    <template v-if="$slots.detail" #detail><slot name="detail" /></template>
    <template v-if="$slots.act" #act><slot name="act" /></template>
  </ConversationAttachedRow>
</template>

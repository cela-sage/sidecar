<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import type { PressHome } from "~/utils/press";

const {
  detail,
  home,
  id,
  isSmall = false,
} = defineProps<{ detail?: string; home?: PressHome; id: string; isSmall?: boolean }>();

const sidecar = $sidecar();
const nav = $nav();
const meta = computed(() => TicketBoard.named(sidecar.catalogue, id));
const { cards } = $board();
</script>

<template>
  <ConversationAttachedRow
    v-if="meta"
    :detail="detail ?? cards.standingOf(meta)"
    has-face
    :is-small="isSmall"
    :title="meta.title"
    @open="nav.go({ kind: 'ticket', slug: meta.slug })"
  >
    <ChannelFace :size="isSmall ? 20 : 28" :speaker="cards.frontOf(meta, home)" />
    <template v-if="$slots.detail" #detail><slot name="detail" /></template>
    <template v-if="$slots.act" #act><slot name="act" /></template>
    <template v-if="$slots.under" #under><slot name="under" /></template>
  </ConversationAttachedRow>
</template>

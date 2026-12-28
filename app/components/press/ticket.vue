<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { PressOutcome } from "~~/shared/types/press";
import { TicketBoard } from "~/utils/ticket/board";

const { detail, given, outcome, title } = defineProps<{
  detail?: string;
  given?: string;
  outcome?: PressOutcome;
  title?: string;
}>();

const sidecar = $sidecar();

const id = computed(() => outcome?.ticket ?? given);
const isKnown = computed(() => !!id.value && !!TicketBoard.named(sidecar.catalogue, id.value));
const missed = computed(() =>
  outcome?.state === "failed" || outcome?.state === "returned" ? outcome.line : undefined,
);
const says = computed(() => missed.value ?? (outcome ? undefined : detail));
const plan = computed(() => missed.value ?? (outcome?.state === "done" ? outcome.line : detail));
</script>

<template>
  <ConversationAttachedTicket v-if="id && isKnown" :id="id" :detail="says">
    <template v-if="$slots.detail" #detail><slot name="detail" /></template>
    <template v-if="$slots.act" #act><slot name="act" /></template>
  </ConversationAttachedTicket>
  <ConversationAttachedRow v-else :can-open="false" :detail="plan" :title="title ?? given ?? ''">
    <Icon name="ticket" />
    <template v-if="$slots.detail" #detail><slot name="detail" /></template>
    <template v-if="$slots.act" #act><slot name="act" /></template>
  </ConversationAttachedRow>
</template>

<script lang="ts" setup>
import { ErrorLine, Icon } from "@cela/design";
import type { PressOutcome } from "~~/shared/types/press";
import { TicketBoard } from "~/utils/ticket/board";
import type { PressHome } from "~/utils/press";

const { detail, given, home, outcome, title } = defineProps<{
  detail?: string;
  given?: string;
  home?: PressHome;
  outcome?: PressOutcome;
  title?: string;
}>();

const sidecar = $sidecar();

const id = computed(() => outcome?.ticket ?? given);
const isKnown = computed(() => !!id.value && !!TicketBoard.named(sidecar.catalogue, id.value));
const missed = computed(() => PressWorlds.failedOf(outcome));
const says = computed(() => (outcome && !missed.value ? undefined : detail));
const plan = computed(() => (outcome?.state === "done" ? outcome.line : detail));
</script>

<template>
  <ConversationAttachedTicket v-if="id && isKnown" :id="id" :detail="says" :home="home">
    <template v-if="$slots.detail" #detail><slot name="detail" /></template>
    <template v-if="$slots.act" #act><slot name="act" /></template>
    <template v-if="missed" #under><ErrorLine class="missed" :text="missed" /></template>
  </ConversationAttachedTicket>
  <ConversationAttachedRow v-else :can-open="false" :detail="plan" :title="title ?? given ?? ''">
    <Icon name="ticket" />
    <template v-if="$slots.detail" #detail><slot name="detail" /></template>
    <template v-if="$slots.act" #act><slot name="act" /></template>
    <template v-if="missed" #under><ErrorLine class="missed" :text="missed" /></template>
  </ConversationAttachedRow>
</template>

<style scoped>
.missed {
  @apply mt-2 pb-(--stamp-line,0px) text-pretty;
}
</style>

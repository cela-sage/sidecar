<script lang="ts" setup>
import { AgentAvatar, Button, Tooltip } from "@cela/design";
import { isApproving } from "~~/shared/types/blocked";
import { agentOf } from "~/components/channel/face.vue";
import type { StackCard } from "~/utils/notice-cards";

const { card } = defineProps<{ card: StackCard }>();

const APPROVE_TIP = "Retries it now, or when its turn ends, and auto mode checks it again";

const stack = $noticeStack();

const isDeciding = computed(() => card.kind === "escalation" && !!stack.deciding[card.id]);
const canApprove = computed(() => card.kind === "blocked" && !isApproving(card.row.state));
const isAnswered = computed(() => card.kind === "escalation" || card.kind === "blocked");
</script>

<template>
  <div v-if="isAnswered" class="row" :data-kind="card.kind" data-region="notice-hidden">
    <span class="head">
      <AgentAvatar v-if="card.speaker" v-bind="agentOf(card.speaker)" :size="18" />
      <span class="where">{{ card.name }}, {{ card.where }}</span>
    </span>
    <span class="text">{{ card.text }}</span>
    <span class="options">
      <template v-if="card.kind === 'escalation'">
        <Button
          v-for="label in card.options"
          :key="label"
          :disabled="isDeciding"
          size="sm"
          variant="secondary"
          @click="stack.decide(card, { pick: label })"
          >{{ label }}</Button
        >
      </template>
      <Tooltip v-if="card.kind === 'blocked' && canApprove" :label="APPROVE_TIP">
        <Button size="sm" variant="secondary" @click="stack.approve(card)">Approve</Button>
      </Tooltip>
      <Button size="sm" variant="ghost" @click="stack.open(card)">Open</Button>
    </span>
  </div>
  <button v-else class="row plain-button focusable" data-region="notice-hidden" type="button" @click="stack.open(card)">
    <span class="head">
      <AgentAvatar v-if="card.speaker" v-bind="agentOf(card.speaker)" :size="18" />
      <span class="where">{{ card.name }}, {{ card.where }}</span>
      <span class="verb">{{ card.kind === "mention" ? "Open post" : "Open" }}</span>
    </span>
    <span class="text">{{ card.text }}</span>
  </button>
</template>

<style scoped>
.row {
  @apply flex flex-col gap-1.5 rounded-lg border-0 bg-surface-raised py-3 pr-3 pl-3.5 text-left text-ink;
  --ink-fill: var(--surface);
}

button.row {
  @apply hover:bg-line;
}

.head {
  @apply flex min-w-0 items-center gap-2;
}

.where {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.text {
  @apply line-clamp-2 ink-text-body;
}

.row[data-kind="blocked"] .text {
  @apply line-clamp-none ink-text-code break-words whitespace-pre-wrap;
}

.options {
  @apply flex flex-wrap gap-1.5 pt-0.5;
}

.verb {
  @apply inline-flex h-7 flex-none items-center rounded-full bg-surface px-3 ink-text-small font-medium text-ink;
}
</style>

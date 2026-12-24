<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import type { LoginMethod } from "~~/shared/types/account";
import type { Question } from "~~/shared/types/question";
import { isApproving } from "~~/shared/types/permission";
import { agentOf } from "~/components/channel/face.vue";
import type { StackCard } from "~/utils/notice/cards";

const METHODS: { label: string; method: LoginMethod }[] = [
  { label: "Claude account", method: "claudeai" },
  { label: "Console", method: "console" },
];
const VERB: Record<StackCard["kind"], string> = {
  blocked: "was stopped by auto mode",
  dismiss: "wants to let some go",
  escalation: "needs you to decide",
  login: "signed us out",
  mention: "asks",
  permission: "wants to run",
  question: "asks",
  stopped: "stopped",
  waits: "has a plan for you",
};

const { card } = defineProps<{ card: StackCard }>();

const needs = $needs();
const logins = $logins();
const isAllShown = ref(false);

const isSending = computed(() => !!needs.sending[card.id]);
const failure = computed(() => needs.failures[card.id]);
const isOpenable = computed(() => ["mention", "permission", "question", "waits"].includes(card.kind));
const verb = computed(() => {
  if (card.kind === "mention" && card.raise.finished) return "is done";
  if (card.kind === "stopped" && card.lines.length > 1) return `stopped ${card.lines.length} chats`;
  return VERB[card.kind];
});
const asked = computed((): Question | undefined =>
  card.kind === "escalation" ? { options: card.options.map((label) => ({ label })), question: card.text } : undefined,
);

const decide = (answer: string): void => {
  if (card.kind !== "escalation") return;
  void needs.decide(card, card.options.includes(answer) ? { pick: answer } : { text: answer });
};
</script>

<template>
  <ChiefPerson
    :face="card.speaker && agentOf(card.speaker)"
    :is-openable="isOpenable"
    :text="card.kind === 'escalation' ? card.where : card.text"
    :verb="verb"
    :who="card.name"
    @open="needs.open(card)"
  >
    <template v-if="!isOpenable" #default>
      <QuestionOptions v-if="asked" class="wide" :is-answering="isSending" :question="asked" @pick="decide" />
      <template v-else-if="card.kind === 'blocked'">
        <span v-if="isApproving(card.row.state)" class="status">{{ card.line }}</span>
        <Button v-else :disabled="isSending" size="sm" variant="primary" @click="needs.approve(card)">Approve</Button>
      </template>
      <template v-else-if="card.kind === 'login'">
        <span v-if="logins.isSigning" class="status">Finish in your browser</span>
        <span v-else class="row">
          <Button
            v-for="{ label, method } in METHODS"
            :key="method"
            size="sm"
            variant="secondary"
            @click="needs.signIn(method, card.ask)"
            >{{ label }}</Button
          >
        </span>
        <ErrorLine v-if="logins.failure" :text="logins.failure" />
      </template>
      <template v-else-if="card.kind === 'stopped'">
        <NoticeStoppedRows
          v-if="card.lines.length > 1"
          class="wide"
          :is-mixed="card.isMixed"
          :is-open="isAllShown"
          :lines="card.lines"
          @more="isAllShown = !isAllShown"
          @open="needs.openLine"
        />
        <span v-if="card.status" class="status">{{ card.status }}</span>
        <Button
          v-if="card.pressable.length"
          :disabled="card.isSending"
          size="sm"
          variant="primary"
          @click="needs.continueAll(card)"
          >{{ card.act }}</Button
        >
      </template>
      <template v-else-if="card.kind === 'dismiss'">
        <NoticeTargets class="wide" :is-open="isAllShown" :rows="card.rows" @more="isAllShown = !isAllShown" />
        <span v-if="card.detail.line" class="status">{{ card.detail.line }}</span>
        <span class="row">
          <Button
            v-for="label in card.options"
            :key="label"
            :disabled="isSending"
            size="sm"
            :variant="label === 'No' ? 'secondary' : 'primary'"
            @click="needs.dismiss(card, label)"
            >{{ label }}</Button
          >
        </span>
      </template>
      <ErrorLine v-if="failure" :text="failure" />
    </template>
  </ChiefPerson>
</template>

<style scoped>
.wide {
  @apply w-full;
}

.row {
  @apply flex flex-wrap gap-1.5;
}

.status {
  @apply ink-text-small text-ink-secondary;
}
</style>

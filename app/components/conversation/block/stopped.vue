<script lang="ts" setup>
import { Button, ErrorLine, Icon, Tooltip, type IconName } from "@cela/design";
import type { StoppedCause } from "~~/shared/types/conversation/stopped";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const ICONS: Record<StoppedCause, IconName> = {
  connection: "cloudOff",
  limit: "gauge",
  login: "logIn",
  credit: "creditCard",
  filter: "shieldAlert",
  toolong: "ruler",
  model: "cpu",
  other: "triangleAlert",
};
const HELP: Partial<Record<StoppedCause, string>> = {
  limit: "Continue can't help until it resets, so send your word after that.",
  login: "Log in from its card, and it sends its ask again.",
  credit: "Add credit, then send your ask again.",
  filter: "The same ask gets the same answer, so reword it.",
  toolong: "Continue would fail the same way. /compact makes room.",
  model: "Continue would fail the same way. /model picks another.",
};
const RESUMES: Partial<Record<StoppedCause, string>> = {
  connection: "It goes on by itself once you're back online.",
  limit: "It goes on by itself once the limit starts again.",
};
const MOVED_ON = "It moved on before your press, so nothing was sent";

const { conversation, isLast, turn } = defineProps<{ conversation: string; isLast: boolean; turn: ConversationTurn }>();
const { stopped } = $conversation();

const cause = computed(() => turn.fault?.cause ?? "other");
const { data: resuming } = useApi(api.wrap.resuming, { immediate: isLast && !!RESUMES[cause.value] });
const row = computed(() => stopped.rows.find((one) => one.key === conversation && one.at === turn.at));
const isPressable = computed(() => isLast && cause.value === "connection" && !!row.value);
const isSending = computed(
  () => !!stopped.batch?.isSending && stopped.batch.rows.some((one) => one.key === conversation),
);
const answer = computed(() => {
  const given = stopped.answered[conversation];
  return given?.at === turn.at ? given.result : undefined;
});
const failure = computed(() =>
  isLast && answer.value?.why === "failed" ? (stopped.failures[conversation] ?? Faults.NOT_SENT.failed) : undefined,
);
const note = computed(() => {
  if (!isLast || failure.value) return undefined;
  if (answer.value && !answer.value.isSent && answer.value.why)
    return answer.value.why === "moved" ? MOVED_ON : Faults.NOT_SENT[answer.value.why];
  return (resuming.value?.isOn ? RESUMES[cause.value] : undefined) ?? HELP[cause.value];
});

const press = (): void => {
  if (row.value) void stopped.press([row.value]);
};
</script>

<template>
  <div
    class="stopped"
    data-region="stopped"
    :data-cause="cause"
    :data-old="!isLast"
    :data-warning="cause === 'connection' && isLast"
  >
    <div class="line">
      <Icon class="icon" :name="ICONS[cause]" :size="14" />
      <p class="words">{{ turn.text }}</p>
      <Tooltip v-if="isPressable" label="Sends continue, as if you typed it">
        <Button class="continue" :disabled="isSending" size="sm" variant="primary" @click="press">
          {{ isSending ? "Sending" : "Continue" }}
        </Button>
      </Tooltip>
    </div>
    <ErrorLine v-if="failure" class="note" :text="failure" />
    <p v-else-if="note" class="note">{{ note }}</p>
  </div>
</template>

<style scoped>
.stopped {
  @apply flex flex-col gap-1 rounded-md bg-surface-raised px-3 py-2 text-ink-secondary;
}

.stopped[data-warning="true"] {
  @apply text-ink;
}

.stopped[data-warning="true"] .icon {
  @apply text-ink;
}

.stopped[data-old="true"] {
  @apply opacity-60;
}

.line {
  @apply flex items-start gap-2;
}

.icon {
  @apply mt-0.5 flex-none;
}

.words {
  @apply m-0 min-w-0 flex-1 ink-text-caption-strong wrap-anywhere;
}

.continue {
  @apply flex-none;
}

.note {
  @apply m-0 pl-6 ink-text-caption wrap-anywhere text-ink-secondary;
}
</style>

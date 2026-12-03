<script lang="ts" setup>
import { Button, Icon } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/tasks";
import { QaTitles } from "~~/shared/utils/qa";

const { meta } = defineProps<{ meta: TaskMeta }>();

const sc = useSidecar();
const ticket = $ticket();
const task = $task();
const note = ref("");
const isSending = ref(false);

const isDone = computed(() => meta.task.state === "finished");
const steps = computed(() => [
  ...TicketBoard.reviewOf(meta),
  ...(isDone.value
    ? [{ key: "sign-off", label: "you", state: "now" as const, says: "in progress", tip: "You sign it off" }]
    : []),
]);
const needsPr = computed(() => !!task.projects.find((one) => one.key === meta.task.project)?.needsPr);
const accept = computed(() => {
  if (isDone.value) return "Sign off";
  if (meta.task.review === "qa") return "Approve";
  if (meta.task.review === "pr") return "Mark it merged";
  return needsPr.value && meta.task.testing?.includes("pr") ? "Accept" : "Accept and close";
});
const qaAgent = computed(
  () => sc.sessions.value.find((one) => !!one.name && QaTitles.slugOf(one.name) === meta.slug)?.key,
);
const passed = computed(() =>
  ticket.entries.flatMap((entry) => (entry.kind === "review" && entry.verdict === "pass" ? [entry] : [])),
);

const saidAt = (step: string): string | undefined => passed.value.findLast((entry) => entry.step === step)?.note;

const judge = async (verdict: "pass" | "back"): Promise<void> => {
  isSending.value = true;
  const said = note.value.trim();
  if (isDone.value && verdict === "pass") await ticket.move({ slug: meta.slug, state: "archived" });
  else await ticket.judge({ slug: meta.slug, verdict, ...(said ? { note: said } : {}) });
  isSending.value = false;
  note.value = "";
  if (!ticket.meta || ticket.meta.task.state !== "review") ticket.toBoard();
};
</script>

<template>
  <aside class="review" aria-label="Review of this ticket">
    <header class="top">
      <h2 class="ink-text-body font-medium">Review</h2>
    </header>
    <ol class="rail scrollbar-none">
      <li v-for="step in steps" :key="step.key" class="step" :data-state="step.state">
        <span class="spine" aria-hidden="true">
          <span class="node"><Icon v-if="step.state === 'done'" name="check" :size="12" /></span>
          <span class="wire" />
        </span>
        <div class="body">
          <span class="ink-text-body font-medium">{{ step.tip }}</span>
          <span v-if="step.key === 'qa' && qaAgent" class="agent"><ProseConversation :conversation="qaAgent" /></span>
          <p v-if="saidAt(step.key)" class="said ink-text-body">{{ saidAt(step.key) }}</p>
          <template v-if="step.state === 'now'">
            <textarea v-model="note" class="note" placeholder="A note, needed if you send it back" />
            <span class="acts">
              <Button :disabled="isSending" size="sm" variant="primary" @click="judge('pass')">{{ accept }}</Button>
              <Button :disabled="isSending || !note.trim()" size="sm" variant="ghost" @click="judge('back')">
                Send back
              </Button>
            </span>
          </template>
        </div>
      </li>
    </ol>
  </aside>
</template>

<style scoped>
.review {
  @apply flex min-h-0 min-w-0 flex-col border-l border-l-line;
}

.top {
  @apply flex h-11 flex-none items-center border-b border-b-line px-4;
}

.top h2 {
  @apply m-0;
}

.rail {
  @apply m-0 flex min-h-0 flex-1 list-none flex-col overflow-y-auto p-4;
}

.step {
  @apply grid grid-cols-[--spacing(5)_minmax(0,1fr)] gap-3;
}

.spine {
  @apply flex flex-col items-center gap-1;
}

.node {
  @apply grid size-5 flex-none place-items-center rounded-full border border-line-strong text-canvas;
}

.step[data-state="done"] .node {
  @apply border-success bg-success;
}

.step[data-state="now"] .node {
  @apply border-line-strong bg-ink-secondary;
}

.step[data-state="todo"] .node {
  @apply border-dashed;
}

.wire {
  @apply w-px flex-1 bg-line-strong;
}

.step:last-child .wire {
  @apply hidden;
}

.body {
  @apply flex min-w-0 flex-col gap-2 pb-5;
}

.step[data-state="todo"] .body {
  @apply text-ink-secondary;
}

.said {
  @apply m-0 text-ink-secondary;
}

.agent {
  @apply flex min-w-0;
}

.acts {
  @apply flex flex-wrap gap-2;
}

.note {
  @apply w-full resize-none rounded-lg bg-surface-raised px-3 py-2 ink-text-body text-ink outline-none placeholder:text-ink-tertiary;
}
</style>

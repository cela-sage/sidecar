<script lang="ts" setup>
import { Badge, Button, ErrorLine, Icon } from "@cela/design";
import type { PressOutcome } from "~~/shared/types/press";
import type { ShellRun } from "~~/shared/types/shell";
import type { PressLine } from "~/utils/press";

const { canRetry, line, outcome, run, shows, title } = defineProps<{
  at?: string;
  below?: boolean;
  canRetry: boolean;
  line?: PressLine;
  outcome: PressOutcome;
  run?: ShellRun;
  shows?: string;
  title?: string;
}>();
const emit = defineEmits<{ again: []; said: [text: string] }>();

const shell = $shell();
const now = useClock(() => outcome.state === "running");
const failure = ref<string>();
const terminal = useTemplateRef<{ focus: () => Promise<void> }>("terminal");
const { hasAsked, isAsking } = useShellAsking({ run: () => run, terminal });

const isFailed = computed(() => outcome.state === "failed");
const printed = computed(() => run?.printed?.trimEnd() ?? "");
const last = computed(() => oneLine(printed.value.split("\n").at(-1) ?? ""));
const isAnswered = computed(() => run?.state === "running" && hasAsked.value);
const going = computed(() => (run ? `Running for ${When.elapsed(now.value - run.startedAt)}` : "On it"));

const says = computed(() => {
  if (isFailed.value) return outcome.line;
  if (outcome.state === "running") return (!isAnswered.value && last.value) || going.value;
  return shows ?? outcome.line;
});
watch(says, (text) => emit("said", text), { immediate: true });

const stop = async (): Promise<void> => {
  failure.value = run && (await shell.stop(run));
};
</script>

<template>
  <ConversationBubble :at="at" :aria-label="title ?? line?.text" :below="below" role="group" :wide="isAnswered">
    <div class="head">
      <span class="mark"><Icon :name="line?.icon ?? 'terminal'" /></span>
      <span class="words">
        <span class="title" :data-code="!title && line?.isCode">{{ title ?? line?.text }}</span>
        <span class="says" :data-state="outcome.state" role="status">{{ says }}</span>
      </span>
      <Badge v-if="isAsking" class="asks" needs>Waits for you</Badge>
      <Button v-if="run?.state === 'running'" class="act" size="sm" variant="secondary" @click="stop">Stop</Button>
      <Button v-else-if="isFailed && canRetry" class="act" size="sm" variant="secondary" @click="emit('again')">
        Try again
      </Button>
    </div>
    <ErrorLine v-if="failure" class="failure" :text="failure" />
    <ConversationCommandTerminal v-if="run && isAnswered" :key="run.id" ref="terminal" :run="run" />
    <div v-if="isFailed && printed" aria-label="What it printed" class="printed" role="log" tabindex="0">
      <pre class="text">{{ printed }}</pre>
    </div>
  </ConversationBubble>
</template>

<style scoped>
.head {
  @apply flex min-w-0 items-center gap-3;
}

.head:has(.act) {
  @apply min-h-10.5;
}

.act {
  @apply -mt-0.5 flex-none self-start;
}

.asks {
  @apply mt-0.5 self-start px-2;
}

.mark {
  @apply grid size-7 flex-none place-items-center self-start rounded-md bg-ink/9 text-ink;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.title {
  @apply ink-text-body-strong wrap-anywhere;
}

.title[data-code="true"] {
  @apply ink-text-meta-strong font-mono leading-5;
}

.says {
  @apply stamp-room ink-text-small text-pretty text-ink-secondary tabular-nums;
}

.says[data-state="failed"] {
  @apply text-danger;
}

.failure {
  @apply mt-2;
}

.printed {
  @apply mt-2.5 mb-(--stamp-line,0px) flex max-h-48 scrollbar-thin flex-col-reverse overflow-y-auto rounded-md bg-surface px-3 py-2.5;
}

.text {
  @apply m-0 ink-text-small font-mono wrap-anywhere whitespace-pre-wrap text-ink-secondary;
}
</style>

<script lang="ts" setup>
import { Badge, Button, ErrorLine, Icon } from "@cela/design";
import type { ShellRun } from "~~/shared/types/shell";
import { ShellRow } from "~~/shared/utils/shell";

const { command, conversation, message, run, shown } = defineProps<{
  command: string;
  conversation: string;
  message?: string;
  run?: ShellRun;
  shown?: ShellShown;
}>();

const shell = $shell();
const sidecar = $sidecar();
const talker = useTalker(() => conversation);
const root = useTemplateRef<HTMLElement>("root");
const terminal = useTemplateRef<{ focus: () => Promise<void> }>("terminal");
const failure = ref<string>();

const name = computed(() => talker.value.name);
const isRunning = computed(() => run?.state === "running");
const isLive = computed(() => isRunning.value && !run?.by);
const now = useClock(() => isRunning.value);
const { isAsking } = useShellAsking({ run: () => run, terminal });

const gate = message
  ? useShellGate({ commands: () => [command], conversation: () => conversation, target: root })
  : undefined;
const warn = computed(() => gate?.warnOf(command) ?? "");

const folder = computed(() => basename(sidecar.sessionOf(conversation)?.cwd ?? ""));
const look = computed((): ShellLook => {
  if (shown) return ShellLooks.ofShown(shown, name.value);
  if (run) return ShellLooks.ofRun({ run, name: name.value, now: now.value });
  return { text: warn.value || `Runs in ${folder.value}`, tone: "muted" };
});
const isRetry = computed(() => !!run?.by && !!run.exit && run.exit !== ShellRow.STOPPED_EXIT);
const printed = computed(() => {
  if (isLive.value || (run?.by && !isRetry.value)) return undefined;
  return shown?.output?.stdout ?? run?.printed;
});
const runLabel = computed(() => {
  if (warn.value) return "Run anyway";
  return run ? "Run again" : "Run";
});

const attempt = async (act: () => Promise<string | undefined>): Promise<void> => {
  failure.value = undefined;
  failure.value = await act();
};

const press = (): Promise<void> => attempt(() => shell.run({ key: conversation, command, ...filled({ message }) }));
</script>

<template>
  <ConversationBubble aria-label="A command" role="group" :wide="isLive">
    <div ref="root" class="head">
      <span class="mark"><Icon name="terminal" /></span>
      <span class="words">
        <code class="line">{{ command }}</code>
        <span class="look" :data-tone="look.tone" role="status">{{ look.text }}</span>
      </span>
      <Badge v-if="isAsking" class="asks" needs>Waits for you</Badge>
      <Button v-if="run && isRunning" class="act" size="sm" variant="secondary" @click="attempt(() => shell.stop(run))">
        Stop
      </Button>
      <Button v-else-if="message || isRetry" class="act" size="sm" variant="secondary" @click="press">
        {{ isRetry ? "Try again" : runLabel }}
      </Button>
    </div>
    <ErrorLine v-if="failure" class="failure" :text="failure" />
    <ConversationCommandTerminal v-if="run && isLive" :key="run.id" ref="terminal" :run="run" />
    <div v-if="printed" class="printed" aria-label="What it printed" role="log" tabindex="0">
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

.line {
  @apply ink-text-meta-strong leading-5 wrap-anywhere whitespace-pre-wrap;
}

.look {
  @apply stamp-room ink-text-small text-pretty text-ink-secondary;
}

.look[data-tone="error"] {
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

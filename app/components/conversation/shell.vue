<script lang="ts" setup>
import { Button, ErrorLine, IconButton, Tooltip } from "@cela/design";
import { useDebounceFn, useResizeObserver } from "@vueuse/core";
import type { ShellRun } from "~~/shared/types/shell";
import type { ShellShown } from "~/utils/shell-shown";

const { run, shown } = defineProps<{ run?: ShellRun; shown?: ShellShown }>();

const REPLAY_AFTER_MS = 2000;
const FOOT = {
  click: "Click to type here.",
  keys: "Your keys go here. Text you type or paste stays out of the chat, and so does what prints after it. Click outside to leave.",
  typed: "You typed, so the model gets what printed before that and the exit code. You still see everything here.",
};

const copyText = useCopy();
const links = useLinks();
const prompt = $prompt();
const shell = $shell();
const actFailure = ref<string>();

const act = async (verb: "cancel" | "stop"): Promise<void> => {
  if (!run) return;
  actFailure.value = undefined;
  actFailure.value = await shell[verb](run);
};
const paneHost = useTemplateRef<HTMLElement>("paneHost");
const terminal = shallowRef<ShellTerminal>();

const id = computed(() => shown?.id ?? run?.id);
const command = computed(() => shown?.command ?? run?.command ?? "");
const look = computed(() => {
  if (shown) return ShellLooks.ofShown(shown);
  return run ? ShellLooks.ofRun(run) : undefined;
});
const isWaiting = computed(() => run?.state === "waiting" && !shown);
const isRunning = computed(() => run?.state === "running" && !shown);
const isHeld = computed(() => !!shown?.output && ShellLooks.isHeld(shown.output));
const showsTerminal = computed(() => isRunning.value || (!!terminal.value && (!shown?.output || isHeld.value)));
const saved = computed(() => shown?.output?.saved);

const foot = computed(() => {
  if (isHeld.value && showsTerminal.value) return ShellLooks.KEPT;
  if (!isRunning.value) return look.value?.foot;
  if (run?.isFrozen) return FOOT.typed;
  return terminal.value?.isFocused.value ? FOOT.keys : FOOT.click;
});
const isFootStrong = computed(() => isRunning.value && (!!run?.isFrozen || !!terminal.value?.isFocused.value));

const copy = (): Promise<void> => {
  const text = (showsTerminal.value && terminal.value?.text()) || (shown && ShellLooks.outputText(shown)) || "";
  return copyText(text);
};

watch(
  [paneHost, () => run?.tab, () => id.value],
  ([host, tab, now]) => {
    if (!host || !now) return;
    const held = ShellTerminals.of(now);
    if (held && held.host.parentElement !== host) host.append(held.host);
    else if (!held && tab && run?.state === "running") {
      const isReattach = Date.now() - (run?.ranAt ?? 0) > REPLAY_AFTER_MS;
      ShellTerminals.open({ id: now, tab, isReattach, onLeft: () => prompt.focus() }, host);
    }
    terminal.value = ShellTerminals.of(now);
    terminal.value?.fit();
  },
  { flush: "post", immediate: true },
);

watch(
  id,
  (now) => {
    terminal.value = ShellTerminals.of(now);
  },
  { immediate: true },
);

watch(
  [() => run?.state, () => run?.exit, () => shown?.output],
  () => {
    if (!id.value) return;
    const exit = shown?.output?.exit ?? run?.exit;
    const hasEnded = !!shown?.output || run?.state === "landing" || run?.state === "landed" || run?.state === "missed";
    if (hasEnded && typeof exit === "number") ShellTerminals.end(id.value, exit);
    if (!shown?.output || isHeld.value) return;
    ShellTerminals.drop(id.value);
    terminal.value = undefined;
  },
  { immediate: true },
);

useResizeObserver(
  paneHost,
  useDebounceFn(() => terminal.value?.fit(), 80),
);
</script>

<template>
  <figure class="shell" aria-label="The command's row">
    <figcaption class="bar">
      <span class="ran">! {{ command }}</span>
      <span v-if="look" class="status" :data-tone="look.status.tone" role="status">{{ look.status.text }}</span>
      <Tooltip v-if="isWaiting && run" label="It won't run">
        <Button size="sm" @click="act('cancel')">Cancel</Button>
      </Tooltip>
      <Tooltip v-if="isRunning && run" label="Kills everything on its terminal, and what printed so far stays">
        <Button class="stop" size="sm" @click="act('stop')">Stop</Button>
      </Tooltip>
      <Tooltip label="Copy the output">
        <IconButton icon="copy" label="Copy the output" size="sm" @click="copy" />
      </Tooltip>
    </figcaption>
    <ErrorLine v-if="actFailure" class="act-failed" :text="actFailure" />
    <Tooltip
      v-if="showsTerminal"
      class="pane-tip"
      label="Click to type here"
      :open="isRunning && !terminal?.isFocused.value ? undefined : false"
    >
      <div
        class="pane"
        :data-focused="!!terminal?.isFocused.value"
        role="group"
        aria-label="The command's terminal"
        :style="{ '--shell-rows': terminal?.rows.value ?? 6, '--shell-cell': `${terminal?.cell.value ?? 18}px` }"
        @click="terminal?.focus()"
      >
        <div ref="paneHost" class="pane-host" />
      </div>
    </Tooltip>
    <div v-else-if="look && (look.lines.length || look.tail)" class="output">
      <div v-for="(line, at) in look.lines" :key="at" class="line" :data-error="line.isError">{{ line.text }}</div>
      <div v-if="look.tail" class="tail">{{ look.tail }}</div>
    </div>
    <div v-if="saved && !showsTerminal" class="more">
      <span class="more-text"
        >{{ ShellLooks.sizeOf(saved.size) }}, so this is the first part and the rest is in a file.</span
      >
      <Tooltip label="Open it in Files">
        <button class="open plain-button focusable" type="button" @click="links.open(saved.path)">Open</button>
      </Tooltip>
    </div>
    <span v-if="foot" class="foot" :data-below="showsTerminal" :data-strong="isFootStrong" role="status">{{
      foot
    }}</span>
  </figure>
</template>

<style scoped>
.act-failed {
  @apply px-3.5 py-2;
}

.pane-tip {
  @apply w-full;
}

.shell {
  @apply m-0 flex min-w-0 flex-col overflow-hidden rounded-lg border border-line;
}

.bar {
  @apply flex h-8.5 flex-none items-center gap-2 border-b border-b-line pr-1.5 pl-3.5;
}

.shell > :last-child.bar {
  @apply border-b-0;
}

.ran {
  @apply min-w-0 flex-1 truncate ink-text-meta text-ink-secondary;
}

.status {
  @apply flex-none ink-text-caption-strong text-ink-secondary;
}

.status[data-tone="error"] {
  @apply text-danger;
}

.stop :deep(svg) {
  @apply fill-current;
}

.pane {
  @apply box-border w-full cursor-text overflow-hidden bg-canvas px-3.5 py-2.5 font-mono;
  height: calc(var(--shell-rows) * var(--shell-cell) + --spacing(5));
}

/* A focused pane takes the line Ink's composer takes while you type in it. */
.pane[data-focused="true"] {
  box-shadow: inset 0 0 0 1px var(--line-strong);
}

.pane-host {
  @apply h-full;
}

.pane-host :deep(.shell-terminal) {
  @apply w-full;
}

.output {
  @apply px-3.5 py-2.5 ink-text-meta;
}

.line {
  @apply min-h-4.5 wrap-anywhere whitespace-pre-wrap text-ink;
}

.line[data-error="true"] {
  @apply text-danger;
}

.tail {
  @apply ink-text-caption font-sans text-ink-secondary;
}

.more {
  @apply flex items-center gap-2 px-3.5 pb-2.5 ink-text-caption text-ink-secondary;
}

.more-text {
  @apply min-w-0 flex-1 text-pretty;
}

.open {
  @apply flex-none border-0 bg-transparent p-0 font-medium text-ink;
}

@media (hover: hover) and (pointer: fine) {
  .open:hover {
    @apply text-ink;
  }
}

.foot {
  @apply px-3.5 pb-2.5 ink-text-caption text-pretty text-ink-secondary;
}

.foot[data-below="true"] {
  @apply pt-2;
}

.foot[data-strong="true"] {
  @apply text-ink;
}
</style>

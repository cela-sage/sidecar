<script lang="ts" setup>
import { until } from "@vueuse/core";
import type { IBuffer } from "@xterm/xterm";
import type { ShellRun } from "~~/shared/types/shell";

const { run } = defineProps<{ run: ShellRun }>();

const ROWS = 20;

const { draft } = $composer();
const host = useTemplateRef<HTMLElement>("host");
const height = ref(0);

// It is asked before the screen's own hook, which takes away the element that holds the focus.
onBeforeUnmount(() => {
  if (host.value?.contains(document.activeElement)) draft.focus();
});

const { term } = useTerminalScreen({ canFocus: () => false, host, isShown: () => !!height.value, rows: ROWS });
useTerminalLink({
  path: `/api/sessions/${encodeURIComponent(run.key)}/shell/${encodeURIComponent(run.id)}`,
  take: TerminalPage.isReport,
  term,
});

const rowsOf = (buffer: IBuffer): number => {
  if (buffer.type === "alternate" || buffer.baseY) return ROWS;
  for (let row = ROWS; row > 0; row -= 1)
    if (buffer.getLine(row - 1)?.translateToString(true)) return Math.max(row, buffer.cursorY + 1);
  return 0;
};

// It opens with what is printed and never gets shorter while it runs, so what stands under it moves only down.
const grow = (): void => {
  const screen = term.value?.element?.querySelector(".xterm-screen");
  if (!term.value || !screen) return;
  height.value = Math.max(height.value, (screen.clientHeight / ROWS) * rowsOf(term.value.buffer.active));
};

onMounted(() => {
  term.value?.onWriteParsed(grow);
  term.value?.onResize(grow);
});

const focus = async (): Promise<void> => {
  await until(height).toMatch(Boolean, { flush: "post" });
  term.value?.focus();
};

defineExpose({ focus });
</script>

<template>
  <div :aria-label="`Answer ${run.command} here`" class="terminal" :data-empty="!height" role="group" @click="focus">
    <div class="shown" :style="{ height: `${height}px` }">
      <div ref="host" class="host" />
    </div>
  </div>
</template>

<style scoped>
.terminal {
  @apply mt-2.5 mb-(--stamp-line,0px) box-border w-160 max-w-full rounded-md bg-surface px-3 py-2.5 focus-within:outline-2 focus-within:outline-focus-ring;
}

.terminal[data-empty="true"] {
  @apply invisible absolute;
}

.shown {
  @apply overflow-hidden;
}

.host {
  @apply font-mono;
}
</style>

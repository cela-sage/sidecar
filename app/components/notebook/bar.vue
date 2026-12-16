<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";
import type { NotebookView } from "~/composables/useNotebook";
import type { KernelState } from "~~/shared/types/notebook";

const { view } = defineProps<{ view: NotebookView }>();

const LABEL: Record<KernelState, string> = {
  busy: "Running",
  dead: "Kernel stopped",
  idle: "Idle",
  missing: "No Jupyter",
  off: "No kernel yet",
  starting: "Starting the kernel…",
};

const kernel = computed(() => view.kernel.value);
const canRun = computed(() => kernel.value !== "missing");
const hasKernel = computed(() => !["missing", "off"].includes(kernel.value));
</script>

<template>
  <div class="bar" data-region="notebook-bar">
    <span class="kernel" :data-state="kernel">
      <span class="light" />
      {{ LABEL[kernel] }}
    </span>
    <ErrorLine v-if="view.failure.value" class="failure" :text="view.failure.value" />
    <Tooltip v-else-if="view.note.value" class="note-tip" :label="view.note.value">
      <span class="note" tabindex="0">{{ view.note.value }}</span>
    </Tooltip>
    <span class="spacer" />
    <Tooltip label="Run every code cell from the top">
      <Button :disabled="!canRun" size="sm" @click="view.runAll">Run all</Button>
    </Tooltip>
    <Tooltip label="Stop the running cell and drop the queue">
      <Button :disabled="!view.isRunning.value" size="sm" variant="ghost" @click="view.interrupt">Interrupt</Button>
    </Tooltip>
    <Tooltip label="Start the kernel over, losing every variable">
      <Button :disabled="!hasKernel" size="sm" variant="ghost" @click="view.restart">Restart</Button>
    </Tooltip>
  </div>
</template>

<style scoped>
.failure {
  @apply min-w-0;
}

/* Held at the top of the pane, so Run all and Interrupt stay in reach down a long notebook. */
.bar {
  @apply sticky top-0 z-2 mx-auto flex w-full max-w-(--page-w) items-center gap-2 border-b border-b-line bg-surface px-(--gutter) py-2;
}

.kernel {
  @apply flex flex-none items-center gap-1.5 ink-text-caption font-medium whitespace-nowrap text-ink-secondary;
}

.light {
  @apply dot bg-ink-tertiary;
}

.kernel[data-state="idle"] .light {
  @apply bg-success;
}

.kernel[data-state="busy"] .light,
.kernel[data-state="starting"] .light {
  @apply animate-pulse bg-invert;
}

.kernel[data-state="dead"] .light,
.kernel[data-state="missing"] .light {
  @apply bg-danger;
}

.note-tip {
  @apply min-w-0;
}

.note {
  @apply block truncate ink-text-caption text-ink-secondary;
}

.spacer {
  @apply flex-1;
}

@media (prefers-reduced-motion: reduce) {
  .kernel .light {
    @apply animate-none;
  }
}
</style>

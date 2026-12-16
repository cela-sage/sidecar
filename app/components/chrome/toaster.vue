<script lang="ts" setup>
import { Toast, Tooltip } from "@cela/design";
import type { Toast as ToastRow } from "~/composables/chrome/state";

const DWELL_MS = 3000;
const UNDO_DWELL_MS = 8000;

const chrome = useChrome();

const front = computed(() => chrome.toasts.value[0]);
const queued = computed(() => chrome.toasts.value.length - 1);

const drop = (id: number): void => {
  chrome.toasts.value = chrome.toasts.value.filter((row) => row.id !== id);
};

const act = (row: ToastRow): void => {
  row.open?.();
  drop(row.id);
};

const durationOf = (row: ToastRow): number => {
  if (row.stays) return 0;
  return row.open ? UNDO_DWELL_MS : DWELL_MS;
};
</script>

<!-- Mounted while empty: a live region that exists before its first message is the one screen readers announce. -->
<template>
  <div class="toaster" data-region="toaster" aria-live="polite">
    <Transition name="toast" mode="out-in">
      <Tooltip v-if="front" :key="front.id" :label="front.tip ?? ''" :open="front.tip ? undefined : false" side="top">
        <Toast
          :action-label="front.open ? (front.action ?? 'Open') : undefined"
          :data-tone="front.tone"
          dismissible
          :duration="durationOf(front)"
          @action="act(front)"
          @close="drop(front.id)"
        >
          {{ front.text }}
        </Toast>
      </Tooltip>
    </Transition>
    <span v-if="queued > 0" class="queued">{{ queued }} more</span>
  </div>
</template>

<style scoped>
.toaster {
  @apply pointer-events-none fixed bottom-12 left-14 z-50 flex items-end gap-2;
}

.toaster > * {
  @apply pointer-events-auto;
}

.queued {
  @apply ink-text-caption text-ink-tertiary;
}

.toast-enter-active,
.toast-leave-active {
  @apply transition-opacity duration-quick ease-out motion-reduce:transition-none;
}

.toast-enter-from,
.toast-leave-to {
  @apply opacity-0;
}
</style>

<script lang="ts" setup>
import { Toast, Tooltip } from "@cela/design";
import { useWindowSize } from "@vueuse/core";
import type { CSSProperties } from "vue";
import type { Toast as ToastRow } from "~/composables/chrome/state";

const DWELL_MS = 3000;
const UNDO_DWELL_MS = 8000;
const EDGE = 24;

const chrome = useChrome();

const front = computed(() => chrome.toasts.value[0]);
const queued = computed(() => chrome.toasts.value.length - 1);

const { height, width } = useWindowSize();
const place = ref<CSSProperties>({});

// Over the prompt in use, which is where the eyes are, and at the foot of a screen that has none.
const settle = (): void => {
  const docks = [...document.querySelectorAll('[data-region="composer-dock"]')].filter(
    (one) => one.getClientRects().length && !one.closest("[inert]"),
  );
  const dock = docks.find((one) => one.contains(document.activeElement)) ?? docks.at(-1);
  const box = dock?.getBoundingClientRect();
  place.value = {
    bottom: `${box ? height.value - box.top : EDGE}px`,
    left: `${box ? box.left + box.width / 2 : width.value / 2}px`,
  };
};

watch([() => front.value?.id, height, width], ([id]) => id && settle(), { flush: "post" });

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
  <div class="toaster" data-region="toaster" aria-live="polite" :style="place">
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
  @apply pointer-events-none fixed z-50 flex max-w-160 -translate-x-1/2 items-end gap-2 pb-2;
}

.toaster > * {
  @apply pointer-events-auto;
}

.queued {
  @apply ink-text-caption text-ink-tertiary;
}

.toast-enter-active,
.toast-leave-active {
  @apply transition-[opacity,translate] duration-base ease-out motion-reduce:transition-none;
}

.toast-enter-from,
.toast-leave-to {
  @apply translate-y-2 opacity-0;
}
</style>

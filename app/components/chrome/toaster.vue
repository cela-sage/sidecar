<script lang="ts" setup>
import type { Toast } from "~/composables/useChrome";

const DWELL_MS = 2800;
// A toast you can open stays long enough to be reached for.
const OPEN_DWELL_MS = 6000;
const VISIBLE = 3;

const chrome = useChrome();

const timers = new Map<number, ReturnType<typeof setTimeout> | undefined>();

const shown = computed(() => chrome.toasts.value.slice(-VISIBLE));
const queued = computed(() => chrome.toasts.value.length - shown.value.length);

const drop = (id: number): void => {
  clearTimeout(timers.get(id));
  timers.delete(id);
  chrome.toasts.value = chrome.toasts.value.filter((row) => row.id !== id);
};

const arm = (row: Toast): void => {
  clearTimeout(timers.get(row.id));
  if (row.stays) return void timers.set(row.id, undefined);
  timers.set(
    row.id,
    setTimeout(() => drop(row.id), row.open ? OPEN_DWELL_MS : DWELL_MS),
  );
};

const press = (row: Toast): void => {
  row.open?.();
  drop(row.id);
};

// Held, not paused: a reader who leaves gets the full dwell again rather than its remainder.
const hold = (id: number): void => {
  clearTimeout(timers.get(id));
};

// Every toast is armed on arrival, including one queued behind the visible three,
// so nothing can pile up unseen while the lane is full.
watch(
  chrome.toasts,
  (rows) => {
    for (const row of rows) if (!timers.has(row.id)) arm(row);
  },
  { immediate: true },
);

onScopeDispose(() => {
  for (const timer of timers.values()) clearTimeout(timer);
});

// A leaver goes absolute so the lane can close up, so it keeps the top it had in the flow.
const pin = (el: Element): void => {
  if (el instanceof HTMLElement) el.style.top = `${el.offsetTop}px`;
};
</script>

<template>
  <!-- Mounted while empty: a live region that exists before its first message is the one screen readers announce. -->
  <TransitionGroup
    tag="div"
    name="toast"
    class="toaster"
    data-region="toaster"
    :data-armed="chrome.comment.armed.value"
    role="status"
    aria-live="polite"
    @before-leave="pin"
  >
    <button
      v-for="row in shown"
      :key="row.id"
      v-press
      class="one"
      type="button"
      :data-tip="row.tip"
      :title="row.tip ? undefined : row.open ? (row.action ?? 'Open') : 'Dismiss'"
      @click="press(row)"
      @focusin="hold(row.id)"
      @focusout="arm(row)"
      @mouseenter="hold(row.id)"
      @mouseleave="arm(row)"
    >
      <UiToast :variant="row.tone">
        <span class="body">
          <span class="text">{{ row.text }}</span>
          <span v-if="row.open" class="open">
            <UiIcon v-if="row.icon" :icon="row.icon" size="sm" />
            <template v-else>{{ row.action ?? "Open" }}</template>
          </span>
        </span>
      </UiToast>
    </button>

    <span v-if="queued > 0" key="queued" class="queued mono-meta">+{{ queued }}</span>
  </TransitionGroup>
</template>

<style scoped>
/* The transient lane, per design-system/components/island.md: top-center, empty at rest. */
.toaster {
  @apply pointer-events-none fixed top-17 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2 transition-all duration-(--duration-base) ease-out;
}

/* Comment mode puts its own banner in this lane, so the toasts move below it. */
.toaster[data-armed="true"] {
  @apply top-28;
}

.one {
  @apply pointer-events-auto cursor-pointer border-0 bg-transparent bg-none p-0;
}

.body {
  @apply inline-flex items-center gap-1.5 text-left;
}

/* Its own box, so the clamp's ellipsis can never swallow the action beside it. */
.text {
  @apply line-clamp-2 min-w-0 wrap-break-word;
}

.open {
  @apply inline-flex flex-none items-center font-semibold opacity-72;
}

.queued {
  @apply rounded-full bg-sunken px-2.25 py-0.75 text-muted;
}

/* New toasts arrive at the bottom and old ones leave off the top, faster than they came. */
.toast-leave-active {
  @apply absolute transition duration-(--duration-press) ease-out;
}

.toast-leave-to {
  @apply -translate-y-2 opacity-0;
}

.toast-move {
  @apply transition-transform duration-(--duration-snappy) ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .toaster {
    @apply transition-none;
  }
}
</style>

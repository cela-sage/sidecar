<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import { Zoom } from "~~/shared/utils/zoom";

const overlay = $previewOverlay();
const links = useLinks();
const closeButton = useTemplateRef<{ $el: HTMLElement }>("closeButton");
const zoom = ref(1);
const isInstant = ref(false);

let returnTo: Element | undefined;

const glance = computed(() => overlay.glance);
const path = computed(() => (glance.value && "path" in glance.value ? glance.value.path : undefined));

const close = (): void => overlay.close();

const total = computed(() => overlay.among.length);

const STEPS: Record<string, -1 | 1> = { ArrowLeft: -1, ArrowRight: 1 };

const closeNow = (): void => {
  isInstant.value = true;
  close();
};

const openInPane = (): void => {
  const file = path.value;
  close();
  if (file) void links.open(file);
};

const pinch = (event: WheelEvent): void => {
  if (!(event.ctrlKey || event.metaKey) || glance.value?.kind !== "diagram") return;
  event.preventDefault();
  zoom.value = Zoom.pinch(zoom.value, event.deltaY);
};

// Claimed before the app's own handler and the thread's, so one press moves or closes the preview and nothing behind it.
useEventListener(
  window,
  "keydown",
  (event: KeyboardEvent) => {
    const by = total.value > 1 ? STEPS[event.key] : undefined;
    if (!glance.value || (event.key !== "Escape" && !by)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (by) overlay.step(by);
    else closeNow();
  },
  { capture: true },
);

watch(glance, async (now, was) => {
  zoom.value = 1;
  if (now && !was) {
    isInstant.value = false;
    returnTo = document.activeElement ?? undefined;
    await nextTick();
    closeButton.value?.$el.focus();
    return;
  }
  if (now) return;
  if (returnTo instanceof HTMLElement) returnTo.focus();
  returnTo = undefined;
});
</script>

<template>
  <div class="host" :data-instant="isInstant">
    <Transition name="preview">
      <div
        v-if="glance"
        class="overlay"
        aria-modal="true"
        data-region="preview"
        role="dialog"
        tabindex="-1"
        :aria-label="glance.title"
        :data-kind="glance.kind"
        @click.self="close"
      >
        <div
          v-if="glance.kind === 'diagram'"
          class="stage"
          data-region="preview-stage"
          @click.self="close"
          @wheel="pinch"
        >
          <div class="diagram item" data-region="preview-diagram">
            <div :style="{ zoom }">
              <DiagramView :diagram="glance.diagram" look="scrolls" />
            </div>
          </div>
        </div>
        <div v-else-if="glance.kind === 'video'" class="stage" data-region="preview-stage" @click.self="close">
          <video :key="glance.src" autoplay class="video item" controls playsinline :src="glance.src" />
        </div>
        <PreviewOverlayPicture
          v-else
          :key="glance.src"
          v-model:zoom="zoom"
          :is-svg="glance.kind === 'svg'"
          :src="glance.src"
          :title="glance.title"
          @dismiss="close"
        />

        <header class="bar" data-region="preview-bar">
          <span class="chip">
            <span class="name">{{ glance.title }}</span>
            <span v-if="glance.byline" class="by">{{ glance.byline }}</span>
          </span>
          <span class="spacer" />
          <span v-if="total > 1" class="control" data-region="preview-steps" role="group" aria-label="Pictures">
            <Tooltip label="Previous" kbd="←">
              <IconButton
                :disabled="overlay.at === 0"
                icon="chevronLeft"
                label="Previous"
                size="sm"
                @click="overlay.step(-1)"
              />
            </Tooltip>
            <span class="place">{{ overlay.at + 1 }} of {{ total }}</span>
            <Tooltip label="Next" kbd="→">
              <IconButton
                :disabled="overlay.at === total - 1"
                icon="chevronRight"
                label="Next"
                size="sm"
                @click="overlay.step(1)"
              />
            </Tooltip>
          </span>
          <span
            v-if="glance.kind !== 'video'"
            class="control zoom-group"
            data-region="preview-zoom"
            role="group"
            aria-label="Zoom"
          >
            <Tooltip label="Zoom out, pinch zooms too">
              <IconButton
                :disabled="Zoom.step(zoom, -1) === zoom"
                icon="minus"
                label="Zoom out"
                size="sm"
                @click="zoom = Zoom.step(zoom, -1)"
              />
            </Tooltip>
            <Tooltip label="Back to fit">
              <Button class="level" size="sm" variant="ghost" @click="zoom = 1">{{ Math.round(zoom * 100) }}%</Button>
            </Tooltip>
            <Tooltip label="Zoom in, pinch zooms too">
              <IconButton
                :disabled="Zoom.step(zoom, 1) === zoom"
                icon="plus"
                label="Zoom in"
                size="sm"
                @click="zoom = Zoom.step(zoom, 1)"
              />
            </Tooltip>
          </span>
          <span v-if="path" class="control">
            <Tooltip label="Open in Files">
              <Button data-region="preview-open" size="sm" variant="ghost" @click="openInPane">
                <Icon name="external" :size="12" />
                Open
              </Button>
            </Tooltip>
          </span>
          <span class="control">
            <Tooltip label="Close" kbd="esc">
              <IconButton
                ref="closeButton"
                data-region="preview-close"
                icon="x"
                label="Close"
                size="sm"
                @click="close"
              />
            </Tooltip>
          </span>
        </header>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.overlay {
  @apply scrim z-70 overscroll-contain outline-none;
}

.stage {
  @apply absolute inset-x-12 top-15 bottom-7 flex items-center justify-center;
}

.diagram {
  --diagram-bg: var(--surface-raised);
  @apply max-h-full max-w-full overflow-auto rounded-xl bg-surface-raised px-3.5 py-2.5 shadow-float;
}

.video {
  @apply max-h-full max-w-full rounded-lg shadow-float;
}

.place {
  @apply min-w-14 text-center ink-text-caption text-ink-secondary tabular-nums;
}

.bar {
  @apply pointer-events-none absolute inset-x-3 top-3 z-1 flex items-center gap-2;
}

.bar > * {
  @apply pointer-events-auto;
}

.spacer {
  @apply flex-1;
}

.chip {
  @apply flex h-9 min-w-0 items-center gap-2 rounded-lg bg-surface px-3 shadow-float;
}

.name {
  @apply min-w-0 truncate ink-text-caption font-medium text-ink;
}

.by {
  @apply flex-none ink-text-caption text-ink-secondary;
}

/* The bar floats over the picture, so each of Ink's buttons sits on a surface of its own. */
.control {
  @apply inline-flex h-9 flex-none items-center gap-0.5 rounded-lg bg-surface px-1 shadow-float;
}

.level {
  @apply min-w-12 font-mono tabular-nums;
}

.preview-enter-active {
  transition: opacity var(--duration-base) var(--ease-out);
}

.preview-leave-active {
  transition: opacity var(--duration-quick) var(--ease-out);
}

.preview-enter-from,
.preview-leave-to {
  @apply opacity-0;
}

.preview-enter-active :deep(.item) {
  transition: scale var(--duration-base) var(--ease-out);
}

.preview-leave-active :deep(.item) {
  transition: scale var(--duration-quick) var(--ease-out);
}

.preview-enter-from :deep(.item),
.preview-leave-to :deep(.item) {
  scale: 0.96;
}

.host[data-instant="true"] .overlay,
.host[data-instant="true"] :deep(.item) {
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .preview-enter-from :deep(.item),
  .preview-leave-to :deep(.item) {
    scale: 1;
  }
}
</style>

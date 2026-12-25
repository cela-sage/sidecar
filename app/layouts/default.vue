<script lang="ts" setup>
import { useLocalStorage, useResizeObserver } from "@vueuse/core";
import { clamp } from "es-toolkit";

const sidecar = $sidecar();
const chrome = useChrome();
const route = useRoute();
const artifact = $artifact();
const task = $task();
const channel = $channel();
const ticket = $ticket();
const layout = $layout();
const cover = $cover();
const stage = $face();
const flow = $projectFlow();

const TREE_W = 288;
const TREE_MIN = 256;
const STRIP_W = 84;
const NARROW = { alone: 820, split: 1700 };
const tree = useLocalStorage("sc:tree", TREE_W);
const side = computed(() => clamp(tree.value, TREE_MIN, layout.sideCap ?? Number.POSITIVE_INFINITY));
const shellEl = useTemplateRef<HTMLElement>("shellEl");
const dockEl = useTemplateRef<HTMLElement>("dockEl");
const boardEl = useTemplateRef<HTMLElement>("boardEl");
// Unset until measured, so the first frame takes the CSS fallback rather than shifting the reading surface once the observer reports.
const dockHeight = ref(0);
const isDown = computed(() => !!sidecar.failure);
// Onboarding has the keyboard while it is up, even as the chats it makes open under it.
const isUnder = computed(() => isDown.value || flow.covers);
const isSplit = computed(() => stage.isOpen && !!route.params.key && !task.slug && !ticket.project);
// With little room the sidebar keeps only its faces, and opens over the chat while the pointer or the keyboard is in it.
const isHalved = computed(
  () => isSplit.value || (!!ticket.project && !!ticket.beside) || (!!task.slug && (!!channel.beside || !!channel.page)),
);
const isNarrow = computed(() => !!layout.width && layout.width < (isHalved.value ? NARROW.split : NARROW.alone));
watch(
  () => (isNarrow.value ? STRIP_W : side.value),
  (width) => (layout.side = width),
  { flush: "sync", immediate: true },
);
const frame = computed(() => windowFrame({ isFull: artifact.isFull, isFullScreen: layout.isFullScreen }));
onMounted(() => {
  const shell = sidecarShell();
  layout.isFullScreen = shell.isFullScreen;
  onScopeDispose(shell.onFullScreen((full) => (layout.isFullScreen = full)));
});

let focused: HTMLElement | undefined;

// The cover takes the keyboard away, so it goes back on return.
watch(isDown, async (down) => {
  if (down) {
    focused = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    return;
  }
  await nextTick();
  focused?.focus();
});

let queued = 0;
let sent = { dock: -1, board: -1 };

// rAF: dock and board are flex siblings, so a sync write re-notifies the other observer.
const publish = (dock: number, board: number): void => {
  if (dock === sent.dock && board === sent.board) return;
  sent = { dock, board };
  cancelAnimationFrame(queued);
  queued = requestAnimationFrame(() => {
    dockHeight.value = dock;
    chrome.frame.set({ dock, board });
  });
};

onScopeDispose(() => cancelAnimationFrame(queued));

useResizeObserver(shellEl, ([entry]) => {
  if (!entry?.contentRect.width) return;
  layout.width = Math.round(entry.contentRect.width);
  layout.height = Math.round(entry.contentRect.height);
});

useResizeObserver(dockEl, ([entry]) => {
  publish(Math.round(entry?.contentRect.height ?? 0), Math.round(boardEl.value?.getBoundingClientRect().width ?? 0));
});

useResizeObserver(boardEl, ([entry]) => {
  publish(Math.round(dockEl.value?.getBoundingClientRect().height ?? 0), Math.round(entry?.contentRect.width ?? 0));
});
</script>

<template>
  <div
    ref="shellEl"
    class="shell"
    :data-drags="frame.drags"
    :data-full="artifact.isFull"
    :data-lights="frame.hasLights"
    :data-narrow="isNarrow"
    :style="{
      '--side-w': `${layout.side}px`,
      '--side-open': `${side}px`,
      ...(dockHeight ? { '--dock-h': `${dockHeight}px` } : {}),
    }"
  >
    <aside
      class="side"
      aria-label="Every team and conversation"
      data-region="workspace-tree"
      :inert="isDown || (flow.covers && flow.coversTree)"
    >
      <ChromeSide />
    </aside>

    <PaneResizer
      v-if="!isNarrow"
      v-model="tree"
      :initial="TREE_W"
      label="Resize the sidebar"
      :max="480"
      :min="TREE_MIN"
    />

    <ChromeLimits class="limits" />

    <div class="panes">
      <div v-show="!ticket.project" class="column" :style="{ '--sidebar-w': `${task.slug ? 0 : stage.width}px` }">
        <div class="body">
          <!-- Covered rather than unmounted, so a restart leaves the conversation, its draft and its place as they were. -->
          <div v-show="!task.slug && !ticket.project" class="page" :inert="isUnder">
            <slot />
          </div>
          <ChannelFront v-if="task.slug" :inert="isUnder" />

          <!-- One row, so the notes take whatever width the board leaves rather than
             the two hugging opposite corners and colliding in the middle. -->
          <div class="foot" data-region="dock-row">
            <div ref="boardEl" class="foot-board" data-region="board-corner">
              <slot name="board" />
            </div>

            <div ref="dockEl" class="foot-dock" data-region="dock-corner">
              <slot name="dock" />
            </div>
          </div>
        </div>

        <ProjectOver :inert="isDown" />
      </div>

      <!-- The column stays mounted under it, so the conversation, its draft and its place are as they were. -->
      <div v-if="ticket.project" class="desk">
        <TicketBoardFront :inert="isDown" />
      </div>

      <Transition name="cover">
        <div v-if="cover.isOpen" class="cover">
          <SettingsScreen v-if="cover.isSettings" :inert="isDown" />
          <RuleScreen v-else-if="cover.rules" :address="cover.rules.address" :from="cover.rules.from" :inert="isDown" />
        </div>
      </Transition>

      <div id="tool-window" class="low" :inert="isDown" />
      <DockPanel />
    </div>

    <ChromeReconnecting v-if="isDown" class="down" />
  </div>
</template>

<style scoped>
.shell {
  @apply relative grid h-screen min-h-140 min-w-190 grid-cols-pane grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-canvas transition-[grid-template-columns] duration-base ease-out;
}

.limits {
  @apply col-start-3 row-start-2;
}

/* Laid over its own column rather than in it, so it can open over the chat and folds in step with the pane that opens. */
.side {
  @apply absolute inset-y-0 left-0 z-24 col-start-1 col-end-2 row-start-1 row-end-3 flex min-h-0 w-[min(var(--side-w),100%)] flex-col overflow-hidden bg-canvas transition-[width,box-shadow] duration-base ease-out;
}

/* A sheet that fills the window covers the sidebar and the limits too. */
.shell[data-full="true"] :is(.side, .limits) {
  @apply invisible;
}

/* The work stands on the window's darker ground, which holds the sidebar and the limits, so its corner turns only where the limits run under it. */
.panes {
  @apply relative col-start-3 row-start-1 grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] rounded-bl-(--corner) border-l border-l-line bg-surface;
}

.shell:has(> .limits) .panes {
  @apply border-b border-b-line;
  --corner: var(--radius-lg);
}

.low {
  @apply row-start-2 min-w-0;
}

.shell[data-narrow="true"] .side:is(:hover, :has(:focus-visible), :has([aria-expanded="true"][aria-haspopup])) {
  @apply w-(--side-open) shadow-float delay-150;
}

.desk {
  @apply relative col-start-1 row-start-1 min-h-0 min-w-0 overflow-hidden rounded-bl-(--corner);
  --float-clear: --spacing(4);
}

.cover {
  @apply relative z-22 col-start-1 row-start-1 min-h-0 min-w-0 overflow-hidden rounded-bl-(--corner);
}

.cover-enter-active,
.cover-leave-active {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform var(--duration-base) var(--ease-out);
}

.cover-enter-from,
.cover-leave-to {
  @apply scale-98 opacity-0;
}

/* Placed by track, since the sidebar leaves the grid's flow and auto-placement would slide both into its column. */
.resizer {
  @apply col-start-2 row-start-1;
}

/* Over the window's rows the handle still resizes, where a drag region would move the window instead. */
.shell[data-drags="true"] .resizer {
  app-region: no-drag;
}

/* The notes float over the panes, so a pane's last row pads by --float-clear to stay clickable above them. */
.column {
  @apply relative col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col overflow-hidden rounded-bl-(--corner) bg-surface;
  --float-clear: calc(max(var(--dock-h, 0px), var(--island-row-h)) + var(--gutter));
}

.body {
  @apply relative min-h-0 flex-1;
}

.page {
  @apply absolute inset-0;
}

.foot {
  @apply pointer-events-none absolute right-(--gutter) bottom-(--gutter) left-(--gutter) z-20 flex items-end gap-2 transition-[opacity,visibility] duration-quick ease-out;
}

.foot-dock {
  @apply flex min-w-0 flex-1 flex-col gap-2 transition-[margin-right] duration-base ease-out;
  margin-right: max(0px, calc(var(--sidebar-w, 0px) - var(--gutter) - --spacing(2)));
}

.foot-board {
  @apply flex-none;
}

.foot-board:not(:has(*)) {
  @apply hidden;
}

.foot-board > :deep(*) {
  @apply pointer-events-auto;
}

/* A grown sheet brings its own islands, and the notes wait in the dock until it shrinks back. */
.shell[data-full="true"] .foot {
  @apply invisible opacity-0 duration-instant;
}

.down {
  @apply z-25 bg-canvas;
}

:root[data-pane-dragging] :is(.shell, .side, .foot-dock) {
  @apply transition-none;
}

@media (prefers-reduced-motion: reduce) {
  .shell,
  .side,
  .foot,
  .foot-dock,
  .cover-enter-active,
  .cover-leave-active {
    @apply transition-none;
  }
}
</style>

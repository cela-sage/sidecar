<script lang="ts" setup>
import { useLocalStorage, useResizeObserver } from "@vueuse/core";
import type { ComponentPublicInstance } from "vue";

const sc = useSidecar();
const chrome = useChrome();
const route = useRoute();
const artifact = $artifact();
const task = $task();
const ticket = $ticket();
const dock = $dock();
const layout = $layout();
const stage = $face();

const TREE_W = 320;
const TREE_MIN = 256;
const tree = useLocalStorage("sc:tree", TREE_W);
const side = computed(() => Math.max(TREE_MIN, Math.min(tree.value, layout.sideCap ?? tree.value)));
const shellEl = useTemplateRef<HTMLElement>("shellEl");
const dockEl = useTemplateRef<HTMLElement>("dockEl");
const doorEl = useTemplateRef<ComponentPublicInstance>("doorEl");
const boardEl = useTemplateRef<HTMLElement>("boardEl");
// Unset until measured, so the first frame takes the CSS fallback rather than shifting the reading surface once the observer reports.
const dockHeight = ref(0);
const doorWidth = ref(0);
const isDown = computed(() => !!sc.failure.value);
const isFullScreen = ref(false);
const frame = computed(() => windowFrame({ isFull: artifact.isFull, isFullScreen: isFullScreen.value }));
onMounted(() => {
  const shell = sidecarShell();
  isFullScreen.value = shell.isFullScreen;
  onScopeDispose(shell.onFullScreen((full) => (isFullScreen.value = full)));
});

let focused: HTMLElement | undefined;

// The cover takes the keyboard away, so it goes back on return, and a conversation that stopped has nothing to return to.
watch(isDown, async (down) => {
  if (down) {
    focused = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    return;
  }
  const isGone =
    !!route.params.key && sc.sessions.value.find((one) => one.key === route.params.key)?.presence !== "online";
  if (isGone) return void navigateTo("/", { replace: true });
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
  if (entry?.contentRect.width) layout.width = Math.round(entry.contentRect.width);
});

useResizeObserver(dockEl, ([entry]) => {
  publish(Math.round(entry?.contentRect.height ?? 0), Math.round(boardEl.value?.getBoundingClientRect().width ?? 0));
});

useResizeObserver(doorEl, ([entry]) => {
  doorWidth.value = Math.round(entry?.contentRect.width ?? 0);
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
    :style="{ '--side-w': `${side}px`, ...(dockHeight ? { '--dock-h': `${dockHeight}px` } : {}) }"
  >
    <ChromeBar :inert="isDown">
      <RunWidget v-if="dock.home.project" :project="dock.home" />
    </ChromeBar>

    <ChromeShellViews :inert="isDown" />

    <div class="panes">
      <aside
        v-show="!ticket.project"
        class="side"
        aria-label="Every workstream and conversation"
        data-region="workspace-tree"
        :data-listed="artifact.isFull && artifact.isListed"
        :inert="isDown"
      >
        <OrgTree />
      </aside>

      <PaneResizer
        v-show="!ticket.project"
        v-model="tree"
        :initial="TREE_W"
        label="Resize the tree"
        :max="480"
        :min="TREE_MIN"
      />

      <div
        v-show="!ticket.project"
        class="column"
        :style="{ '--sidebar-w': `${task.slug ? 0 : stage.width}px`, '--door-w': `${doorWidth}px` }"
      >
        <div class="body">
          <!-- Covered rather than unmounted, so a restart leaves the conversation, its draft and its place as they were. -->
          <div v-show="!task.slug && !ticket.project" class="page" :inert="isDown">
            <slot />
          </div>
          <ChannelFront v-if="task.slug" :inert="isDown" />

          <!-- One row, so the notes take whatever width the board leaves rather than
             the two hugging opposite corners and colliding in the middle. -->
          <div class="foot" data-region="dock-row">
            <div ref="boardEl" class="foot-board" data-region="board-corner">
              <slot name="board" />
            </div>

            <div ref="dockEl" class="foot-dock" data-region="dock-corner">
              <slot name="dock" />
            </div>

            <ChromeAskDoor v-if="!isDown && !ticket.project" ref="doorEl" />
          </div>
        </div>

        <ProjectOver :inert="isDown" />
      </div>

      <!-- The tree and the column stay mounted under it, so the conversation, its draft and its place are as they were. -->
      <div v-if="ticket.project" class="desk">
        <TicketFront v-if="ticket.slug" :inert="isDown" />
        <TicketBoardFront v-else :inert="isDown" />
        <div v-if="!ticket.slug && !isDown" class="desk-door"><ChromeAskDoor /></div>
      </div>

      <div id="tool-window" class="low" :inert="isDown" />
      <DockPanel />
    </div>

    <ChromeShellSides :inert="isDown" />
    <ChromeShellStatus :inert="isDown" />

    <ListeningScreen v-if="isDown" class="down" state="reconnecting" />
  </div>
</template>

<style scoped>
.shell {
  @apply relative grid h-screen min-h-140 min-w-190 grid-cols-[--spacing(11)_minmax(0,1fr)_--spacing(11)] grid-rows-[--spacing(11)_minmax(0,1fr)_--spacing(7)] overflow-hidden bg-canvas;
}

.panes {
  @apply relative grid min-h-0 min-w-0 grid-cols-pane grid-rows-[minmax(0,1fr)_auto] gap-x-1;
}

.side {
  @apply col-start-1 row-start-1 flex min-h-0 flex-col overflow-hidden rounded-2xl bg-raised shadow-sm;
}

.low {
  @apply col-span-full row-start-2 min-w-0;
}

/* Over a grown sheet the tree floats at its left edge, so another task opens without leaving fullscreen. */
.side[data-listed="true"] {
  @apply fixed top-14 bottom-2 left-2 z-28 w-85 rounded-box border border-border shadow-lg;
}

.desk {
  @apply relative col-span-full row-start-1 min-h-0 min-w-0;
  --float-clear: --spacing(4);
}

.desk-door {
  @apply pointer-events-none absolute right-2 bottom-2 z-20 flex;
}

.desk-door > :deep(*) {
  @apply pointer-events-auto;
}

/* Placed by track, since the floating tree leaves the grid and auto-placement would slide both into its column. */
.resizer {
  @apply col-start-2 row-start-1;
}

/* Over the window's rows the handle still resizes, where a drag region would move the window instead. */
.shell[data-drags="true"] .resizer {
  app-region: no-drag;
}

/* The notes and the door float over the panes, so a pane's last row pads by --float-clear to stay clickable above them. */
.column {
  @apply relative col-start-3 row-start-1 flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl bg-raised shadow-sm;
  --float-clear: calc(max(var(--dock-h, 0px), var(--island-row-h)) + var(--gutter));
}

.body {
  @apply relative min-h-0 flex-1;
}

.page {
  @apply absolute inset-0;
}

.foot {
  @apply pointer-events-none absolute right-(--gutter) bottom-(--gutter) left-(--gutter) z-20 flex items-end gap-2 transition-[opacity,visibility] duration-(--duration-fast) ease-out;
}

.foot-dock {
  @apply flex min-w-0 flex-1 flex-col gap-2;
  margin-right: max(0px, calc(var(--sidebar-w, 0px) - var(--gutter) - var(--door-w, 0px) - --spacing(2)));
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
  @apply invisible opacity-0 duration-(--duration-press);
}

.down {
  @apply z-25 bg-canvas;
}

@media (prefers-reduced-motion: reduce) {
  .foot {
    @apply transition-none;
  }
}
</style>

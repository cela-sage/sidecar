<script lang="ts" setup>
import { useElementSize, useResizeObserver } from "@vueuse/core";
import { clamp } from "es-toolkit";

const sidecar = $sidecar();
const route = useRoute();
const artifact = $artifact();
const task = $task();
const channel = $channel();
const ticket = $ticket();
const layout = $layout();
const cover = $cover();
const settings = $settings();
const chief = $chief();
const stage = $face();
const { flow } = $project();
const leaving = $leaving();

const STRIP_W = 84;
const NARROW = { alone: 820, split: 1700 };
const saved = $saved();
const side = computed(() => clamp(saved.org.width, Pane.tree.min, layout.sideCap ?? Number.POSITIVE_INFINITY));
const shellEl = useTemplateRef<HTMLElement>("shellEl");
const dockEl = useTemplateRef<HTMLElement>("dockEl");
const projectEl = useTemplateRef<HTMLElement>("projectEl");
const limitsEl = useTemplateRef<HTMLElement>("limitsEl");
const { width: limitsWidth } = useElementSize(limitsEl, undefined, { box: "border-box" });
// Unset until measured, so the first frame takes the CSS fallback rather than shifting the reading surface once the observer reports.
const dockHeight = ref(0);
const isDown = computed(() => !!sidecar.failure);
const isCovered = computed(() => flow.covers || leaving.isShown || settings.isOpen);
const isBehind = computed(() => isCovered.value || chief.isCalled);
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

useFocusReturn(() => isDown.value);
useFocusReturn(() => settings.isOpen);
useFocusReturn(() => chief.isCalled);

let queued = 0;

const stageTop = (): number => {
  const style = getComputedStyle(document.documentElement);
  const px = (token: string): number => Number.parseFloat(style.getPropertyValue(token)) || 0;
  return px("--gutter") * 2 + px("--island-row-h");
};

onScopeDispose(() => cancelAnimationFrame(queued));

useResizeObserver(shellEl, ([entry]) => {
  if (!entry?.contentRect.width) return;
  layout.width = Math.round(entry.contentRect.width);
  layout.height = Math.round(entry.contentRect.height);
  layout.stageTop = stageTop();
});

// A frame later, since the board beside it is a flex sibling that a write at once would measure again.
useResizeObserver(dockEl, ([entry]) => {
  cancelAnimationFrame(queued);
  queued = requestAnimationFrame(() => (dockHeight.value = Math.round(entry?.contentRect.height ?? 0)));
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
      '--limits-w': `${limitsWidth}px`,
      ...(dockHeight ? { '--dock-h': `${dockHeight}px` } : {}),
    }"
  >
    <div ref="projectEl" class="project">
      <aside
        class="side"
        aria-label="Every team and conversation"
        data-region="workspace-tree"
        :inert="isDown || isBehind"
      >
        <ChromeSide />
      </aside>

      <PaneResizer
        v-if="!isNarrow"
        v-model="saved.org.width"
        :inert="isBehind || flow.phase !== 'idle'"
        :initial="Pane.tree.initial"
        label="Resize the sidebar"
        :max="480"
        :min="Pane.tree.min"
      />

      <div class="panes" data-region="panes" :inert="isBehind">
        <div v-show="!ticket.project" class="column" :style="{ '--sidebar-w': `${task.slug ? 0 : stage.width}px` }">
          <div class="body">
            <!-- Covered rather than unmounted, so a restart leaves the conversation, its draft and its place as they were. -->
            <div v-show="!task.slug && !ticket.project" class="page" :inert="isDown">
              <slot />
            </div>
            <ChannelFront v-if="task.slug" :inert="isDown" />

            <!-- One row, so the notes take the width the board leaves and the two never collide in the middle. -->
            <div class="foot" data-region="dock-row">
              <div class="foot-board" data-region="board-corner">
                <slot name="board" />
              </div>

              <div ref="dockEl" class="foot-dock" data-region="dock-corner">
                <slot name="dock" />
              </div>
            </div>
          </div>
        </div>

        <!-- The column stays mounted under it, so the conversation, its draft and its place are as they were. -->
        <div v-if="ticket.project" class="desk">
          <TicketBoardFront :inert="isDown" />
        </div>

        <Transition name="cover">
          <div v-if="cover.rules" class="cover">
            <RuleScreen :address="cover.rules.address" :from="cover.rules.from" :inert="isDown" />
          </div>
        </Transition>

        <div id="tool-window" class="low" :inert="isDown" />
        <DockPanel />
      </div>

      <footer class="edge" data-region="edge" :inert="isDown || isBehind">
        <DockStrip />
      </footer>
    </div>

    <div ref="limitsEl" class="limits" :inert="isDown || isCovered"><ChromeLimits /></div>

    <ChiefOver v-if="projectEl" :project="projectEl" />
    <SettingsOver />
    <ProjectOver />
    <Transition name="leave">
      <ProjectLeave v-if="leaving.isShown" />
    </Transition>

    <ChromeReconnecting v-if="isDown" class="down" />
  </div>
</template>

<style scoped>
.shell {
  @apply relative grid h-screen min-h-140 min-w-190 grid-cols-pane grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-canvas transition-[grid-template-columns] duration-base ease-out motion-reduce:transition-none;
}

/* All of the project in one box, which steps back as one piece when Chief of Staff comes over it. */
.project {
  @apply relative col-span-full row-span-full grid origin-top grid-cols-subgrid grid-rows-subgrid;
}

.edge {
  @apply col-start-3 row-start-2 flex h-9 min-w-0 items-center;
  padding-right: var(--limits-w, 0px);
}

/* The plan is the user's own and no project's, so it stays as it is while the project steps back from under it. */
.limits {
  @apply relative col-start-3 row-start-2 self-center justify-self-end;
}

/* Laid over its own column rather than in it, so it can open over the chat and folds in step with the pane that opens. */
.side {
  @apply absolute inset-y-0 left-0 z-24 col-start-1 col-end-2 row-start-1 row-end-3 flex min-h-0 w-[min(var(--side-w),100%)] flex-col overflow-hidden bg-canvas transition-[width,box-shadow] duration-base ease-out motion-reduce:transition-none;
}

/* A sheet that fills the window covers the sidebar and the strip under it too. */
.shell[data-full="true"] :is(.side, .edge, .limits) {
  @apply invisible;
}

/* The work stands on the window's darker ground, which holds the sidebar and the strip, so its corner turns where the two meet. */
.panes {
  @apply relative col-start-3 row-start-1 grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] rounded-bl-(--corner) border-b border-l border-line bg-surface;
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
  @apply motion-reduce:transition-none;
}

.cover-enter-from,
.cover-leave-to {
  @apply scale-98 opacity-0;
}

.leave-leave-active {
  @apply transition-opacity duration-base ease-out motion-reduce:transition-none;
}

.leave-leave-to {
  @apply opacity-0;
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
  @apply pointer-events-none absolute right-(--gutter) bottom-(--gutter) left-(--gutter) z-20 flex items-end gap-2 transition-[opacity,visibility] duration-quick ease-out motion-reduce:transition-none;
}

.foot-dock {
  @apply flex min-w-0 flex-1 flex-col gap-2 transition-[margin-right] duration-base ease-out motion-reduce:transition-none;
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
  @apply z-37 bg-canvas;
}

:root[data-pane-dragging] :is(.shell, .side, .foot-dock) {
  @apply transition-none;
}
</style>

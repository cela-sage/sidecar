<script lang="ts" setup>
import { useElementSize } from "@vueuse/core";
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

const NARROW = { alone: 820, split: 1700 };
const saved = $saved();
const side = computed(() => clamp(saved.org.width, Pane.tree.min, layout.sideCap ?? Number.POSITIVE_INFINITY));
const shellEl = useTemplateRef<HTMLElement>("shellEl");
const dockEl = useTemplateRef<HTMLElement>("dockEl");
const columnEl = useTemplateRef<HTMLElement>("columnEl");
useChatSlide(columnEl);
const projectEl = useTemplateRef<HTMLElement>("projectEl");
const limitsEl = useTemplateRef<HTMLElement>("limitsEl");
const { width: limitsWidth } = useElementSize(limitsEl, undefined, { box: "border-box" });
const dockHeight = useShellSize({ dock: dockEl, shell: shellEl });
const isDown = computed(() => !!sidecar.failure);
const isCovered = computed(() => flow.covers || leaving.isShown || settings.isOpen);
const isBehind = computed(() => isCovered.value || chief.isCalled);
const isSplit = computed(() => stage.isOpen && !!route.params.key && !task.slug && !ticket.project);
const isHalved = computed(
  () =>
    isSplit.value ||
    ticket.hasChat ||
    (!!ticket.project && !!ticket.beside) ||
    (!!task.slug && (!!channel.beside || !!channel.page)),
);
const isNarrow = computed(() => !!layout.width && layout.width < (isHalved.value ? NARROW.split : NARROW.alone));
watch(
  () => (isNarrow.value ? Pane.strip : side.value),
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
</script>

<template>
  <div
    ref="shellEl"
    class="shell"
    :data-crossing="chief.crossing"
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
    <div
      ref="projectEl"
      class="project"
      :data-space="chief.crossing === 'in' && !chief.isInFront ? 'project' : undefined"
    >
      <ChromeSideFrame class="side" :inert="isDown || isBehind" :open-width="side" />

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
        <div
          v-show="!ticket.project || ticket.hasChat"
          ref="columnEl"
          class="column"
          :data-beside="ticket.hasChat"
          :data-space="chief.crossing && chief.isInFront ? 'chief' : undefined"
          :style="{
            '--sidebar-w': `${task.slug ? 0 : stage.width}px`,
            ...(ticket.hasChat ? { width: `${layout.chatWidth}px` } : {}),
          }"
        >
          <div class="body">
            <!-- Covered rather than unmounted, so a restart leaves the conversation, its draft and its place as they were. -->
            <div v-show="!task.slug && (!ticket.project || ticket.hasChat)" class="page" :inert="isDown">
              <slot />
            </div>
            <ChannelFront v-if="task.slug" :inert="isDown" />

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

        <PaneResizer
          v-if="ticket.hasChat"
          v-model="saved.code.chatWidth"
          class="chat-edge"
          edge="end"
          :initial="Pane.chat.initial"
          label="Resize the chat"
          :max="layout.chatMost"
          :min="Pane.chat.min"
        />

        <div v-if="ticket.project" class="desk">
          <RoutineFront v-if="ticket.page === 'coming'" :inert="isDown" :project="ticket.project" />
          <CodeFront v-else-if="ticket.page === 'code'" :inert="isDown" />
          <TicketBoardFront v-else :inert="isDown" />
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
        <DockStrip v-if="!chief.isInFront" class="settle" />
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

.project {
  @apply relative col-span-full row-span-full grid origin-top grid-cols-subgrid grid-rows-subgrid bg-canvas;
}

.edge {
  @apply col-start-3 row-start-2 flex h-9 min-w-0 items-center;
  padding-right: var(--limits-w, 0px);
}

.limits {
  @apply relative col-start-3 row-start-2 self-center justify-self-end;
}

.shell[data-full="true"] :is(.side, .edge, .limits) {
  @apply invisible;
}

.panes {
  @apply relative col-start-3 row-start-1 grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] grid-rows-[minmax(0,1fr)_auto] rounded-bl-(--corner) border-b border-l border-line bg-surface;
  --corner: var(--radius-lg);
}

.low {
  @apply row-start-2 min-w-0;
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

.column {
  @apply relative col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col overflow-hidden rounded-bl-(--corner) bg-surface;
  --float-clear: calc(max(var(--dock-h, 0px), var(--island-row-h)) + var(--gutter));
}

.column[data-beside="true"] {
  @apply z-1 col-start-3 row-start-1 row-end-3 rounded-none border-l border-l-line;
}

/* What floats in the code stays under a page of the chat that fills the window. */
.column[data-beside="true"] ~ .desk {
  @apply isolate;
}

.chat-edge {
  @apply col-start-2 row-start-1 row-end-3;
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

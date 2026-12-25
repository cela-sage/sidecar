<script lang="ts" setup>
import { Button, ErrorLine, Icon, IconButton, Tooltip } from "@cela/design";
import { uniq } from "es-toolkit";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { DockTab } from "~~/shared/types/dock";
import type { DockProject, DockTool } from "~/stores/dock";
import type { PillFace } from "~/utils/background-shell";
import type { DockOffer } from "~/utils/dock";

interface Kept {
  where: DockProject;
  count: number;
  tip: string;
  faces: PillFace[];
}

const NAMES: Record<DockTool, string> = { terminal: "Terminal", run: "Run", claude: "Claude" };
const HOLDS: Record<DockTool, string> = { terminal: "terminals", run: "runs", claude: "conversations" };
const OFFERS: Record<DockOffer, { label: string; tip: string }> = {
  wake: { label: "Wake up", tip: "Wakes this conversation and attaches it here" },
  attach: { label: "Attach", tip: "Attaches this conversation here" },
};
const HEIGHT = 224;

const dock = $dock();
const agents = $agentShells();

const front = computed(() => dock.front);
const isShown = computed(() => dock.isOpen && dock.isReady && (dock.tool !== "claude" || dock.isFacing));
const theirs = computed(() => dock.tabsOf(front.value.key, dock.tool));
const shown = computed(() => dock.shownOf(front.value.key, dock.tool));
const agent = computed(() => (shown.value?.task ? agents.shellOf(shown.value) : undefined));
const isTerminal = computed(() => dock.tool === "terminal");
const failing = computed(() => (shown.value?.status === "failed" ? (shown.value.failing ?? []) : []));

const kept = computed((): Kept[] => {
  const isElsewhere = ({ project }: { project: string }): boolean => project !== front.value.key;
  const terminals = dock.tabs.filter((tab) => tab.kind === "shell" && isElsewhere(tab));
  const running = agents.shells.filter((one) => one.isRunning && isElsewhere(one));
  return uniq([...terminals, ...running].map((one) => one.project)).map((project) => {
    const where = dock.groupOf(project);
    const theirs = running.filter((one) => one.project === project);
    const yours = terminals.filter((one) => one.project === project).length;
    return {
      where,
      count: yours + theirs.length,
      tip: AgentShell.pillTipOf({ terminals: yours, shells: theirs, project: where.name }),
      faces: AgentShell.facesOf(theirs),
    };
  });
});

const dragging = ref<DockTab>();
const hover = ref<{ id: string; side: "before" | "after" }>();

const carry = (event: DragEvent, tab: DockTab): void => {
  event.dataTransfer?.setData("application/x-sidecar-dock-tab", tab.id);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  requestAnimationFrame(() => (dragging.value = tab));
};

const letGo = (): void => {
  dragging.value = undefined;
  hover.value = undefined;
};

const over = (event: DragEvent, tab: DockTab): void => {
  const el = event.currentTarget;
  if (!dragging.value || !(el instanceof HTMLElement)) return;
  event.preventDefault();
  if (tab.id === dragging.value.id) return void (hover.value = undefined);
  const { left, width } = el.getBoundingClientRect();
  hover.value = { id: tab.id, side: event.clientX < left + width / 2 ? "before" : "after" };
};

const drop = (event: DragEvent, tab: DockTab): void => {
  const moved = dragging.value;
  const side = hover.value?.side;
  letGo();
  if (!moved || !side) return;
  event.preventDefault();
  const others = theirs.value.filter((one) => one.id !== moved.id);
  dock.move(moved, others.findIndex((one) => one.id === tab.id) + (side === "after" ? 1 : 0));
};

const { accept, failure, isAttaching, isOpening, offer, openShell, session } = useDockFollow(front);
const closeFailure = ref<string>();

const close = async (tab: DockTab): Promise<void> => {
  closeFailure.value = undefined;
  closeFailure.value = await dock.close(tab);
};

const claudeLine = (): string => {
  const one = session.value;
  if (isAttaching.value) return "Attaching…";
  if (!one) return "No conversation in front, so there is nothing to attach";
  if (one.archived) return `${nameOf(one)} has no background job to attach`;
  return one.presence === "offline" ? `${nameOf(one)} is asleep` : `${nameOf(one)} is not attached here`;
};

const EMPTY: Record<DockTool, () => string> = {
  terminal: () => (isOpening.value ? `Opening a shell in ${front.value.name}…` : `No shells in ${front.value.name}`),
  run: () => `Nothing has run in ${front.value.name}`,
  claude: claudeLine,
};

useShortcuts({
  "Alt+F12": () => dock.toggle(),
  "Mod+T": { run: () => void openShell(), when: () => dock.isOpen && isTerminal.value },
});
</script>

<template>
  <Teleport defer to="#tool-window">
    <div v-if="isShown" class="low">
      <PaneResizer
        v-model="dock.height"
        axis="y"
        edge="end"
        :initial="HEIGHT"
        label="Resize the tool window"
        :max="1200"
        :min="140"
      />
      <section
        class="dock"
        data-region="dock"
        data-theme="dark"
        :aria-label="`${NAMES[dock.tool]}, ${front.name}`"
        :style="{ height: `${dock.height}px` }"
      >
        <header class="bar">
          <div class="tabs" role="tablist" :aria-label="`${front.name}'s ${HOLDS[dock.tool]}`">
            <div
              v-for="tab in theirs"
              :key="tab.id"
              class="tab"
              role="presentation"
              :data-agent="!!tab.task"
              :data-dragging="dragging?.id === tab.id"
              :data-drop="hover?.id === tab.id ? hover.side : undefined"
              :data-selected="tab.id === shown?.id"
              @dragleave="hover = undefined"
              @dragover="over($event, tab)"
              @drop="drop($event, tab)"
            >
              <button
                class="label focusable"
                draggable="true"
                role="tab"
                type="button"
                :aria-selected="tab.id === shown?.id"
                :data-kind="tab.kind"
                @click="dock.pick(tab)"
                @dragend="letGo"
                @dragstart="carry($event, tab)"
              >
                <template v-if="tab.kind === 'shell'">
                  <Icon name="terminal" :size="12" />
                  {{ tab.title }}
                </template>
                <DockAgentTab v-else-if="tab.task" :tab="tab" />
                <template v-else-if="tab.kind === 'run'">
                  <RunStatusMark :status="tab.status" />
                  {{ tab.title }}
                </template>
                <template v-else>
                  <span v-if="dock.sessionOf(tab)?.role" class="role">{{ dock.sessionOf(tab)?.role }}</span>
                  {{ dock.sessionOf(tab)?.name ?? tab.key }}
                </template>
              </button>
              <Tooltip :label="`Close ${dock.labelOf(tab)}`">
                <IconButton
                  class="close"
                  :data-empty="!!tab.task && tab.status === 'running'"
                  icon="x"
                  :label="`Close ${dock.labelOf(tab)}`"
                  size="sm"
                  @click="close(tab)"
                />
              </Tooltip>
            </div>
            <Tooltip v-if="agent?.isRunning" :label="`Stops ${agent.agent}'s shell`">
              <Button
                :disabled="agents.stopping.includes(agent.id)"
                size="sm"
                variant="secondary"
                @click="agents.stop(agent)"
              >
                Stop
              </Button>
            </Tooltip>
            <Tooltip v-if="isTerminal" kbd="⌘T" label="New terminal">
              <IconButton :disabled="isOpening" icon="plus" label="New terminal" size="sm" @click="openShell" />
            </Tooltip>
          </div>
          <Tooltip v-if="dock.tool === 'claude' && offer" :label="OFFERS[offer].tip">
            <Button :disabled="isAttaching" size="sm" variant="ghost" @click="accept">
              {{ OFFERS[offer].label }}
            </Button>
          </Tooltip>
          <ErrorLine v-if="closeFailure || failure" :text="closeFailure ?? failure ?? ''" />
          <span class="spacer" />
          <RunWidget v-if="dock.home.project" />
          <Tooltip v-for="one in kept" :key="one.where.key" :label="one.tip">
            <span class="kept">
              <ProjectFace
                v-if="one.where.project && one.where.tint"
                :icon="one.where.project.icon"
                :image="one.where.project.image"
                :name="one.where.project.name"
                :project="one.where.project.key"
                :tint="one.where.tint"
              />
              {{ one.where.name }} · {{ one.count }} {{ one.count === 1 ? "shell" : "shells" }} still running
              <span v-if="one.faces.length" class="faces">
                <OrgAgentIcon
                  v-for="face in one.faces"
                  :key="face.key"
                  :face="face.face"
                  :name="face.face.name"
                  :role="face.role"
                  :size="14"
                />
              </span>
            </span>
          </Tooltip>
          <Tooltip kbd="⌥F12" label="Hide">
            <IconButton icon="chevronDown" label="Hide" size="sm" @click="dock.isOpen = false" />
          </Tooltip>
        </header>

        <div class="body">
          <RunFailure v-if="shown && failing.length" :lines="failing" :tab="shown" />
          <div class="screens">
            <DockScreen v-for="tab in dock.tabs" :key="tab.id" :is-shown="tab.id === shown?.id" :tab="tab" />
            <DockAgentScreen v-if="agent" :key="`${agent.id}:${agent.task.id}`" :shell="agent" />
            <p v-if="!shown" class="state empty">{{ EMPTY[dock.tool]() }}</p>
          </div>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.low {
  @apply flex flex-col;
}

.dock {
  @apply box-border flex flex-none flex-col overflow-hidden rounded-bl-(--corner) border-t border-t-line bg-surface text-ink;
}

.bar {
  @apply flex h-12 flex-none items-center gap-2 px-3;
}

.tabs {
  @apply flex min-w-0 items-center gap-1 overflow-x-auto;
}

.tab {
  @apply relative inline-flex h-7 flex-none items-center rounded-lg ink-text-meta text-ink-secondary transition-colors duration-instant ease-out;
}

.tab:hover {
  @apply bg-ink/5 text-ink;
}

.tab[data-selected="true"] {
  @apply bg-ink/10 text-ink;
}

.tab[data-agent="true"] {
  @apply transition-[opacity,translate,color,background-color] duration-(--duration-settle) ease-out starting:-translate-x-1 starting:opacity-0;
}

.tab[data-dragging="true"] {
  @apply opacity-40;
}

.tab[data-drop="before"]::before,
.tab[data-drop="after"]::after {
  content: "";
  @apply absolute inset-y-1 w-0.5 rounded-full bg-invert;
}

.tab[data-drop="before"]::before {
  @apply left-0;
}

.tab[data-drop="after"]::after {
  @apply right-0;
}

.label {
  @apply inline-flex h-full cursor-pointer items-center gap-1.5 rounded-lg bg-transparent pr-1 pl-2.5;
}

.close {
  @apply opacity-0;
}

.close[data-empty="true"] {
  @apply invisible;
}

.tab:hover .close,
.tab:focus-within .close,
.tab[data-selected="true"] .close {
  @apply opacity-100;
}

.role {
  @apply rounded-sm bg-canvas px-1.25 py-px ink-text-meta font-medium tracking-wide text-ink-secondary;
}

.spacer {
  @apply flex-1;
}

.kept {
  @apply inline-flex h-6 flex-none items-center gap-1.5 rounded-full bg-surface-raised px-2.25 ink-text-meta tracking-wider text-ink-secondary;
}

.faces {
  @apply inline-flex items-center gap-0.5 pl-1;
}

.body {
  @apply flex min-h-0 flex-1 flex-col;
}

.screens {
  @apply relative min-h-0 flex-1;
}

.state {
  @apply state-line;
}

.empty {
  @apply absolute inset-0 text-center;
}

@media (prefers-reduced-motion: reduce) {
  .tab {
    @apply transition-none;
  }

  .tab[data-agent="true"] {
    @apply transition-opacity starting:translate-x-0;
  }
}
</style>

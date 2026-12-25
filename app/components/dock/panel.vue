<script lang="ts" setup>
import { Button, ErrorLine, IconButton, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { DockTab } from "~~/shared/types/dock";
import { Seated } from "~~/shared/utils/seated";
import type { DockTool } from "~/stores/dock";
import type { DockOffer } from "~/utils/dock";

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
  if (one.archived) return `${Seated.nameOf(one)} has no background job to attach`;
  return one.presence === "offline" ? `${Seated.nameOf(one)} is asleep` : `${Seated.nameOf(one)} is not attached here`;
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
            <DockTabs :shown="shown" :tabs="theirs" @close="close" />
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
          <DockElsewhere :project="front.key" />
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

.spacer {
  @apply flex-1;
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
</style>

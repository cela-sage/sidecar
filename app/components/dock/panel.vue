<script lang="ts" setup>
import type { DockTool } from "~/stores/dock";

const HEIGHT = 260;

const dock = $dock();
const agents = $agentShells();
const chief = $chief();

const LABEL: Record<DockTool, string> = { git: "Git", run: "Run", terminal: "Terminal" };

const shown = computed(() => dock.shown);
const isGit = computed(() => dock.tool === "git");
const isEmptyRun = computed(() => dock.tool === "run" && !shown.value);
const isShown = computed(
  () => dock.isOpen && dock.isReady && !chief.isInFront && (isGit.value || !!shown.value || isEmptyRun.value),
);
const agent = computed(() => (shown.value?.task ? agents.shellOf(shown.value) : undefined));
const failing = computed(() => (shown.value?.status === "failed" ? (shown.value.failing ?? []) : []));
</script>

<template>
  <Teleport defer to="#tool-window">
    <div v-if="isShown" class="low">
      <PaneResizer
        v-model="dock.height"
        axis="y"
        edge="end"
        :initial="HEIGHT"
        label="Resize the panel"
        :max="1200"
        :min="140"
      />
      <section
        id="dock"
        class="dock"
        data-region="dock"
        :aria-label="LABEL[dock.tool]"
        :style="{ height: `${dock.height}px` }"
      >
        <DockHead v-if="shown" />
        <RunFailure v-if="shown && failing.length" :lines="failing" :tab="shown" />
        <CodeWindow v-if="isGit" />
        <div v-else class="screens">
          <DockScreen v-for="tab in dock.held" :key="tab.id" :is-shown="tab.id === shown?.id" :tab="tab" />
          <DockAgentScreen v-if="agent" :key="`${agent.id}:${agent.task.id}`" :shell="agent" />
          <div v-if="isEmptyRun" class="start"><RunMenu flat /></div>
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

.screens {
  @apply relative min-h-0 flex-1;
}

.start {
  @apply absolute inset-0 overflow-y-auto p-2;
}

.start > * {
  @apply max-w-120;
}
</style>

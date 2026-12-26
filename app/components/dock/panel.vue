<script lang="ts" setup>
const HEIGHT = 224;

const dock = $dock();
const agents = $agentShells();

const shown = computed(() => dock.shownOf(dock.front.key));
const isShown = computed(() => dock.isOpen && dock.isReady && !!shown.value);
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
        label="Resize the terminal"
        :max="1200"
        :min="140"
      />
      <section
        id="dock"
        class="dock"
        data-region="dock"
        :aria-label="shown && dock.labelOf(shown)"
        role="tabpanel"
        :style="{ height: `${dock.height}px` }"
      >
        <RunFailure v-if="shown && failing.length" :lines="failing" :tab="shown" />
        <div class="screens">
          <DockScreen v-for="tab in dock.tabs" :key="tab.id" :is-shown="tab.id === shown?.id" :tab="tab" />
          <DockAgentScreen v-if="agent" :key="`${agent.id}:${agent.task.id}`" :shell="agent" />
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
  @apply box-border flex flex-none flex-col overflow-hidden rounded-bl-(--corner) border-t border-t-line bg-surface pt-1 text-ink;
}

.screens {
  @apply relative min-h-0 flex-1;
}
</style>

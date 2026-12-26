<script lang="ts" setup>
import { Grow } from "@cela/design";

const settings = $settings();
const sidecar = $sidecar();

const { foldUp, unfold } = useGrowth((panel) => {
  const button = document.querySelector<HTMLElement>('[data-region="side-settings"]');
  if (!button) return undefined;
  return {
    body: panel.querySelector<HTMLElement>(":scope > *") ?? undefined,
    home: Grow.homeOf(button),
    panel,
  };
});
</script>

<template>
  <Transition :css="false" @enter="unfold" @leave="foldUp">
    <div v-if="settings.isOpen" class="over" :inert="!!sidecar.failure">
      <SettingsScreen />
    </div>
  </Transition>
</template>

<style scoped>
.over {
  @apply absolute inset-0 z-36 overflow-clip bg-surface;
}

.shell[data-drags="true"] .over {
  app-region: no-drag;
}
</style>

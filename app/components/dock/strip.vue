<script lang="ts" setup>
import { Asterisk, ChevronUp, Play, Terminal } from "@lucide/vue";

const route = useRoute();
const sc = useSidecar();
const dock = $dock();

const front = computed(() => dock.projectOf(String(route.params.key ?? "")));
const session = computed(() => sc.sessions.value.find((one) => one.key === route.params.key));
const shells = computed(() => dock.tabsOf(front.value.key, "terminal").map((tab) => dock.labelOf(tab)));
const claudes = computed(() => dock.tabsOf(front.value.key, "claude").map((tab) => dock.labelOf(tab)));
const runs = computed(() => dock.tabsOf(front.value.key, "run"));
const run = computed(
  () => runs.value.find((one) => one.status === "failed") ?? runs.value.find((one) => one.status === "running"),
);
const failing = computed(() => (run.value?.status === "failed" ? run.value.failing?.[0] : undefined));
const runTip = computed(() => {
  if (failing.value) return "Open the failed run";
  return run.value ? `${run.value.title} · ${run.value.status} · opens its output` : "Open the runs";
});
</script>

<template>
  <div
    v-if="!dock.isOpen"
    class="strip"
    data-region="dock-strip"
    role="toolbar"
    :aria-label="`Tool windows, ${front.name}`"
  >
    <button
      class="tool plain-button focusable"
      type="button"
      data-tip="Open the terminal"
      @click="dock.open('terminal')"
    >
      <UiIcon :icon="Terminal" size="xs" />
      <span class="name">Terminal</span>
      <span v-if="shells.length" class="holds">{{ shells.join(" · ") }}</span>
    </button>

    <span class="rule" aria-hidden="true" />

    <button
      class="tool plain-button focusable"
      type="button"
      :data-tip="runTip"
      @click="dock.open('run', run)"
    >
      <UiIcon :icon="Play" size="xs" />
      <span class="name">Run</span>
      <span v-if="run" class="holds">{{ run.title }}</span>
    </button>
    <span v-if="failing" class="line" data-tip="The line that names the failure">{{ failing }}</span>

    <span class="rule" aria-hidden="true" />

    <button
      class="tool plain-button focusable"
      type="button"
      :data-tip="session ? `Attach ${nameOf(session)} here` : 'Open Claude'"
      @click="dock.open('claude')"
    >
      <UiIcon :icon="Asterisk" size="xs" />
      <span class="name">Claude</span>
      <span v-if="claudes.length" class="holds">{{ claudes.join(" · ") }}</span>
    </button>

    <span class="spacer" />
    <UiIconButton
      :icon="ChevronUp"
      icon-size="xs"
      label="Show the dock"
      size="sm"
      tip="Show the dock · ⌥F12"
      @click="dock.toggle()"
    />
  </div>
</template>

<style scoped>
.strip {
  @apply flex h-8 flex-none items-center gap-0.5 border-t border-t-border pr-1.5 pl-2;
}

.tool {
  @apply inline-flex h-6 min-w-0 cursor-pointer items-center gap-1.75 rounded-lg border-0 bg-transparent pr-2.25 pl-2 text-muted transition-colors duration-(--duration-fast) ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .tool:hover {
    @apply bg-sunken text-fg;
  }
}

.name {
  @apply flex-none typo-caption-strong text-fg;
}

.holds {
  @apply truncate typo-mono-micro text-muted;
}

.rule {
  @apply mx-1 h-3.5 w-px flex-none bg-border;
}

.line {
  @apply min-w-0 truncate pl-0.5 typo-mono-micro text-muted;
}

.spacer {
  @apply flex-1;
}

@media (prefers-reduced-motion: reduce) {
  .tool {
    @apply transition-none;
  }
}
</style>

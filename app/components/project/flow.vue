<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import { useElementSize } from "@vueuse/core";

const emit = defineEmits<{ open: [stage: HTMLElement] }>();

const LIVE_MS = 1500;

const np = $newProject();
const flow = $projectFlow();
const setup = $setup();
const proposal = $projectProposal();
const rules = $projectRule();
const outfits = $projectOutfits();
const voices = $projectVoices();
const creation = $projectCreation();
const root = useTemplateRef<HTMLElement>("root");
const dock = useTemplateRef<{ answerFirst: () => void }>("dock");

const { height, width } = useElementSize(root, { height: 0, width: 0 }, { box: "border-box" });
const size = computed(() => ({ height: height.value, width: width.value }));
const room = computed(() => StagePlaces.roomOf(size.value));
const fit = computed(() => StagePlaces.fitOf(size.value));

const BEFORE_CHART = new Set(["folders", "reading", "setup"]);
const hasChart = computed(() => !np.draft.isAwaiting && !!flow.step && !BEFORE_CHART.has(flow.step));
watch(
  () => hasChart.value && rules.isDue,
  (isDue) => isDue && rules.writeMissing(),
  { immediate: true },
);
watch(
  () => hasChart.value && !creation.isMaking && !creation.made && outfits.isDue,
  (isDue) => isDue && void outfits.drawMissing(),
  { immediate: true },
);
watch(
  () => hasChart.value && voices.isDue,
  (isDue) => isDue && void voices.writeMissing(),
  { immediate: true },
);

// A reading stops where Claude Code went away or was signed out, which is asked for before the folders.
watch(
  () => proposal.phase,
  async (phase) => {
    if (phase !== "failed" || flow.step !== "reading") return;
    await setup.load();
    if (setup.isNeeded) await flow.goTo("folders");
  },
);

// Everyone is up, and what is said about it is read before the window takes its place.
const isLive = computed(() => flow.step === "running" && creation.isSettled && !creation.late.length && !flow.filming);
watch(isLive, (now, _, onCleanup) => {
  if (!now) return;
  const timer = setTimeout(flow.finish, LIVE_MS);
  onCleanup(() => clearTimeout(timer));
});
watch(
  () => flow.isDone,
  (isDone) => isDone && root.value && emit("open", root.value),
);
</script>

<template>
  <section ref="root" class="flow ink-scene" aria-label="New project">
    <div
      v-if="width"
      class="room"
      :style="{ '--fit': fit, '--flow': `${room.width}px`, '--h': `${room.height}px`, '--w': `${room.width}px` }"
    >
      <ProjectStage :room="room" @send="dock?.answerFirst()" />
      <ProjectDock ref="dock" />
    </div>
    <Tooltip v-if="!flow.isFirst && !flow.isDone" class="close" label="Close, and the draft stays in the sidebar">
      <IconButton icon="x" label="Close" size="sm" @click="flow.close()" />
    </Tooltip>
  </section>
</template>

<style scoped>
.flow {
  @apply relative size-full overflow-hidden;
}

.room {
  @apply relative h-(--h) w-(--w);
  zoom: var(--fit);
}

.close {
  @apply absolute top-2 right-3 z-6;
}

.shell[data-drags="true"] .close {
  app-region: no-drag;
}
</style>

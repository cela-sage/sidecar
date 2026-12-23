<script lang="ts" setup>
import { Button, IconButton, Steps, Tooltip } from "@cela/design";
import { Monaco } from "@cela/design/editor";
import { useElementSize } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { FlowStep } from "~/utils/project";

const { step } = defineProps<{ step: FlowStep }>();
const emit = defineEmits<{ open: [stage: HTMLElement] }>();

const STEPS: { id: FlowStep; label: string }[] = [
  { id: "folders", label: "Folders" },
  { id: "domains", label: "Domains" },
  { id: "teams", label: "Teams" },
  { id: "name", label: "Name" },
  { id: "create", label: "Create" },
];
const LABELS = STEPS.map((one) => one.label);
const PRESSED = "a, button, [role='button'], [role='menu']";

const np = $newProject();
const flow = $projectFlow();
const proposal = $projectProposal();
const chart = $projectChart();
const rules = $projectRule();
const creation = $projectCreation();
const ask = $projectAsk();

const root = useTemplateRef<HTMLElement>("root");
const { height, width } = useElementSize(root, { height: 0, width: 0 }, { box: "border-box" });
const size = computed(() => ({ height: height.value, width: width.value }));
const { read: readSpots, spots } = useStepSpots(() => root.value ?? undefined);

const at = computed(() => (step === "reading" ? 1 : STEPS.findIndex((one) => one.id === step)));
const hasChart = computed(() => step === "domains" || step === "teams");
const canGoBack = computed(() => !creation.made && !creation.isMaking);

const isNamed = computed(() => !!np.draft.name.trim() && np.isTokenValid && !np.tokenClash && !np.nameClash);
const isCharted = computed(() => np.draft.domains.length > 0 && !np.draft.isAwaiting && !chart.naming);
const GATES: Record<FlowStep, () => boolean> = {
  create: () => creation.isSettled,
  domains: () => isCharted.value,
  folders: () => np.scanned.length > 0 && np.toFix === 0,
  name: () => isNamed.value,
  reading: () => false,
  teams: () => isCharted.value,
};
const canContinue = computed(() => GATES[step]());

const go = (next: FlowStep): void => {
  readSpots();
  rules.close();
  chart.drop();
  void flow.goTo(next);
};

const startReading = (): void => {
  if (proposal.isCurrent && np.draft.domains.length) return go("domains");
  void proposal.read();
  go("reading");
};

const NEXT: Record<FlowStep, () => void> = {
  create: () => root.value && emit("open", root.value),
  domains: () => go("teams"),
  folders: startReading,
  name: () => {
    void creation.create();
    go("create");
  },
  reading: () => undefined,
  teams: () => go("name"),
};
const goNext = (): void => {
  if (canContinue.value) NEXT[step]();
};

const pickStep = (index: number): void => {
  const picked = STEPS[index];
  if (picked && canGoBack.value) go(picked.id);
};

const writeOwn = (): void => {
  proposal.writeOwn();
  go("domains");
  chart.startDomain();
};

const isPressed = (): boolean => !!document.activeElement?.closest(PRESSED);
const leave = (): boolean => {
  if (rules.open) rules.close();
  else if (ask.exchange) ask.hush();
  else if (flow.isFirst) return false;
  else flow.close();
  return true;
};

useShortcuts(
  {
    Enter: () => !isPressed() && !rules.open && goNext(),
    "Mod+Enter": { inInput: true, run: () => (rules.open ? rules.done() : false) },
    "Mod+Z": () => {
      if (hasChart.value && !rules.open) ask.undo();
    },
  },
  { dismiss: leave, layer: Layer.Surface },
);

// The first rule opens at once, because the editor and the colours of its Markdown are loaded before anyone asks for one.
const warmEditor = async (): Promise<void> => {
  const { editor } = await Monaco.load();
  await editor.colorize("# Rules", "markdown", {});
};
onMounted(() => requestIdleCallback(() => void warmEditor()));

const canWrite = computed(() => !np.draft.isAwaiting && step !== "folders" && step !== "reading");
watch(
  () => canWrite.value && rules.isDue,
  (due) => {
    if (due) rules.writeMissing();
  },
  { immediate: true },
);
</script>

<template>
  <section
    ref="root"
    class="flow ink-scene"
    aria-label="New project"
    :data-still="flow.isStill"
    :style="{ '--flow': `${width}px` }"
  >
    <template v-if="width">
      <ProjectStepFolders v-if="step === 'folders'" />
      <ProjectStepReading
        v-else-if="step === 'reading'"
        :size="size"
        :spots="spots"
        @end="go('domains')"
        @own="writeOwn"
      />
      <ProjectChart v-else-if="step === 'domains' || step === 'teams'" :size="size" :step="step" />
      <ProjectStepName v-else-if="step === 'name'" :size="size" :spots="spots" />
      <ProjectStepCreate v-else :size="size" :spots="spots" @open="goNext" />
    </template>

    <header class="top" :data-first="flow.isFirst">
      <Steps :back="canGoBack" :current="at" label="Steps" :steps="LABELS" @select="pickStep" />
      <span class="grow" />
      <Tooltip v-if="!flow.isFirst" kbd="esc" label="Close, and the draft stays in the tree">
        <IconButton icon="x" label="Close" size="sm" @click="flow.close()" />
      </Tooltip>
    </header>

    <footer v-if="step !== 'create'" class="foot">
      <ProjectDock :has-face="step === 'folders'" />
      <div class="bar">
        <Button v-if="rules.open" kbd="⌘↵" variant="primary" @click="rules.done()">Done</Button>
        <Button v-else :disabled="!canContinue" kbd="↵" variant="primary" @click="goNext">
          {{ step === "name" ? `Create ${np.draft.name}` : "Continue" }}
        </Button>
      </div>
    </footer>
  </section>
</template>

<style scoped>
.flow {
  @apply relative flex size-full flex-col justify-between overflow-hidden;
}

.flow[data-still="true"] :deep(.ink-cue) {
  @apply animate-none;
}

.top,
.foot {
  @apply relative z-3;
}

.top {
  @apply flex h-14 flex-none items-center gap-4 pr-4 pl-5;
}

.shell[data-lights="true"] .top[data-first="true"] {
  @apply pl-20;
}

.foot {
  @apply flex-none;
}

.bar {
  @apply box-border flex h-14.25 items-center justify-end border-t border-line px-5;
}

.grow {
  @apply flex-1;
}

.shell[data-drags="true"] .top {
  app-region: drag;
}

.shell[data-drags="true"] .top :deep(button) {
  app-region: no-drag;
}
</style>

<script lang="ts" setup>
import { Button, IconButton, Kinetic, Steps, Tooltip } from "@cela/design";
import type { FlowStep } from "~/stores/project/flow";

const STEPS: { id: FlowStep; label: string }[] = [
  { id: "folders", label: "Folders" },
  { id: "domains", label: "Domains" },
  { id: "teams", label: "Teams" },
  { id: "name", label: "Name" },
  { id: "create", label: "Create" },
];

const DOCK: Partial<Record<FlowStep, { hint: string; placeholder: string }>> = {
  domains: { hint: "Chief of Staff redraws the domains", placeholder: "Ask Chief of Staff to split, merge or rename domains" },
  teams: { hint: "Chief of Staff redraws the teams", placeholder: "Ask Chief of Staff to split, merge or move teams" },
};

const { step } = defineProps<{ step: FlowStep }>();

const np = $newProject();
const flow = $projectFlow();
const isTrayOpen = ref(false);
const canPick = ShellPicks.canPick();

const stepAt = computed(() => STEPS.findIndex((one) => one.id === step));
const labels = STEPS.map((one) => one.label);
const isCreating = computed(() => !!np.creation);
const isReady = computed(() => np.phase === "ready");
const missing = computed(() => np.creation?.leads.filter((one) => one.state === "failed") ?? []);
const allStarted = computed(() => !!np.creation?.leads.every((one) => one.state === "started"));
const dock = computed(() => (isReady.value || np.phase === "proposing" ? DOCK[step] : undefined));

const canContinue = computed<boolean>(() => {
  const gates: Record<FlowStep, boolean> = {
    folders: np.scanned.length > 0 && np.toFix === 0,
    domains: isReady.value && np.draft.domains.length > 0,
    teams: isReady.value,
    name: !!np.draft.name.trim() && np.isTokenValid && !np.tokenClash && !np.isMaking,
    create: allStarted.value,
  };
  return gates[step];
});

const heroes: Record<FlowStep, () => string> = {
  folders: () => "Pick the folders.",
  domains: () => (isReady.value ? "Your domains." : "Reading your folders."),
  teams: () => "Your teams.",
  name: () => "Name it.",
  create: () => {
    if (np.refusal) return `${np.draft.name} is not made yet.`;
    return allStarted.value ? `${np.draft.name} is running.` : `${np.draft.name} is starting.`;
  },
};

const leads: Record<FlowStep, () => string> = {
  folders: () => "Pick the folders of one project, Sidecar reads them and proposes how the work divides.",
  domains: () => {
    if (np.phase === "failed") return "The last part did not finish, and the reading is kept.";
    if (!isReady.value) return "Haiku reads each folder, then Opus proposes how the work divides.";
    return np.draft.summary || "Each domain gets a lead. Rename, merge or remove any, or ask Chief of Staff.";
  },
  teams: () => "The lasting squads inside each domain. Click a team to rename it.",
  name: () => "Type over the name. Click the icon to use your own image.",
  create: () => {
    if (np.refusal) return "Nothing was created.";
    if (missing.value.length) return `${np.draft.name} exists. Start the rest now, or later from their rows.`;
    return "Chief of Staff and the Domain Leads are joining their channels.";
  },
};

const primary = computed(() => {
  if (step === "name") return `Create ${np.draft.name}`;
  if (step === "create") return `Open ${np.draft.name}`;
  return "Continue";
});

const goTo = (id: FlowStep): void => flow.openNew(id);

const goNext = (): void => {
  if (!canContinue.value) return;
  if (step === "create") return np.land();
  if (step === "folders") void np.read();
  if (step === "name") void np.create();
  const next = STEPS[stepAt.value + 1];
  if (next) goTo(next.id);
};

const goBack = (): void => {
  const back = STEPS[stepAt.value - 1];
  if (back) goTo(back.id);
};

const pickStep = (at: number): void => {
  const picked = STEPS[at];
  if (picked && !isCreating.value) goTo(picked.id);
};
</script>

<template>
  <section class="flow" aria-label="New project">
    <header class="top">
      <span class="side" />
      <Steps :back="!isCreating" :current="stepAt" label="Steps" :steps="labels" @select="pickStep" />
      <span class="side end">
        <Tooltip label="Close · esc. The draft stays in the tree">
          <IconButton icon="x" label="Close" size="sm" @click="flow.close()" />
        </Tooltip>
      </span>
    </header>

    <div class="scroll">
      <div class="column" :data-wide="step === 'teams'">
        <div class="said">
          <Kinetic :key="heroes[step]()" class="hero" tag="h1" :text="heroes[step]()" />
          <p class="lead">{{ leads[step]() }}</p>
        </div>
        <ProjectStepFolders v-if="step === 'folders'" />
        <ProjectStepDomains v-else-if="step === 'domains'" />
        <ProjectStepTeams v-else-if="step === 'teams'" />
        <ProjectStepName v-else-if="step === 'name'" />
        <ProjectStepCreate v-else />
      </div>
    </div>

    <div v-if="isTrayOpen" class="tray" role="dialog" aria-label="This project's folders">
      <div class="tray-head">Folders<span class="tray-n">{{ np.draft.folders.length }}</span></div>
      <div v-for="scan in np.scanned" :key="scan.path" class="tray-row">
        <span class="tray-name">{{ scan.name }}</span>
        <span class="tray-path">{{ homePath(scan.path) }}</span>
        <Tooltip label="Leave it out">
          <IconButton icon="x" label="Leave it out" size="sm" @click="np.removeFolder(scan.path)" />
        </Tooltip>
      </div>
      <ProjectPickGate is-labelled>
        <Button :disabled="!canPick" size="sm" variant="ghost" @click="np.pick()">
          {{ canPick ? "Add a folder" : ShellPicks.staleFor("folders") }}
        </Button>
      </ProjectPickGate>
    </div>

    <footer class="foot">
      <ProjectDock v-if="dock" :hint="dock.hint" :placeholder="dock.placeholder" />
      <div class="bar">
        <Tooltip v-if="!isCreating && step !== 'folders'" label="Add or remove a folder at any step">
          <Button size="sm" variant="ghost" @click="isTrayOpen = !isTrayOpen">
            {{ plural(np.draft.folders.length, "folder") }}
          </Button>
        </Tooltip>
        <span class="grow" />
        <Button v-if="stepAt > 0 && !isCreating" @click="goBack">Back</Button>
        <Button v-if="step === 'create' && np.refusal" @click="np.create()">Try again</Button>
        <Button v-else-if="missing.length" @click="np.land()">Continue without {{ missing[0]?.title }}</Button>
        <Button v-else :disabled="!canContinue" variant="primary" @click="goNext">{{ primary }}</Button>
      </div>
    </footer>
  </section>
</template>

<style scoped>
.flow {
  @apply relative flex size-full flex-col bg-surface;
}

.top {
  @apply flex h-14 flex-none items-center gap-4 px-5;
}

.shell[data-drags="true"] .top {
  app-region: drag;
}

.shell[data-drags="true"] .top :deep(button) {
  app-region: no-drag;
}

.side {
  @apply flex flex-1;
}

.end {
  @apply justify-end;
}

.scroll {
  @apply flex min-h-0 flex-1 justify-center overflow-y-auto px-6 pt-10 pb-6;
}

.column {
  @apply flex h-fit w-180 max-w-full flex-col gap-8;
}

.column[data-wide="true"] {
  @apply w-250;
}

.said {
  @apply flex flex-col gap-3;
}

.hero {
  @apply m-0 ink-text-display-xl font-medium text-balance;
}

.lead {
  @apply m-0 max-w-140 ink-text-body-lg text-pretty text-ink-secondary;
}

.tray {
  @apply absolute bottom-18 left-5 z-9 box-border flex w-110 flex-col rounded-md border border-line bg-surface-raised px-1 pt-1 pb-1.5 shadow-float;
  --ink-fill: var(--surface);
}

.tray-head {
  @apply flex h-8.5 items-center gap-2 px-2.5 ink-text-caption font-medium;
}

.tray-n {
  @apply ink-text-meta font-medium text-ink-secondary;
}

.tray-row {
  @apply flex h-8 items-center gap-2 rounded-lg pr-1 pl-2.5;
}

.tray-name {
  @apply w-22 flex-none truncate ink-text-caption font-medium;
}

.tray-path {
  @apply min-w-0 flex-1 truncate ink-text-meta text-ink-secondary;
}

.foot {
  @apply flex flex-none flex-col items-center gap-3 px-5 pt-2 pb-4;
}

.bar {
  @apply flex w-full items-center gap-2.5;
}

.grow {
  @apply flex-1;
}
</style>

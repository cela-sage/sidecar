<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import type { FlowStep } from "~/stores/project-flow";

const STEPS: { id: FlowStep; label: string }[] = [
  { id: "folders", label: "Folders" },
  { id: "face", label: "Face" },
  { id: "domains", label: "Domains" },
  { id: "rules", label: "Rules" },
  { id: "create", label: "Create" },
];

const { step } = defineProps<{ step: FlowStep }>();

const np = $newProject();
const flow = $projectFlow();
const isTrayOpen = ref(false);
const canPick = ShellPicks.canPick();

const stepAt = computed(() => STEPS.findIndex((one) => one.id === step));
const currentName = computed(() => STEPS[stepAt.value]?.label ?? "");
const isCreating = computed(() => !!np.creation);
const isRunning = computed(() => np.phase === "reading" || np.phase === "proposing");
const faceReady = computed(() => !!np.draft.name.trim() && np.isTokenValid && !np.tokenClash);
const ruleReady = computed(() => np.draft.ruleChoice !== "waiting");

const canContinue = computed<boolean>(() => {
  const gates: Record<FlowStep, boolean> = {
    folders: np.scanned.length > 0 && np.toFix === 0,
    face: faceReady.value,
    domains: np.phase === "ready" && np.draft.domains.length > 0,
    rules: ruleReady.value,
    create: !isCreating.value && !np.isMaking,
  };
  return gates[step];
});

const nextTip = computed(() => {
  if (step === "folders" && np.toFix) return `Fix the ${plural(np.toFix, "folder")} marked first`;
  if (step === "rules" && np.draft.ruleChoice === "proposed") return "Agents load it from the moment you press Create";
  if (step === "create") return "Create · ⌘↵";
  return undefined;
});

const nextLabel = computed(() => {
  if (step === "create") return isCreating.value ? "Creating" : `Create ${np.draft.name}`;
  if (step === "rules" && np.draft.ruleChoice === "proposed")
    return np.draft.domains.some((one) => one.rule.trim()) ? "Use every draft" : "Use this rule";
  return "Continue";
});

const hasLeft = computed(() => step === "rules" && np.draft.ruleChoice === "proposed");

const goTo = (id: FlowStep): void => flow.openNew(id);

const goNext = (): void => {
  if (!canContinue.value) return;
  if (step === "folders") void np.read();
  if (step === "rules" && np.draft.ruleChoice === "proposed") np.draft.ruleChoice = "used";
  if (step === "create") return void np.create();
  const next = STEPS[stepAt.value + 1];
  if (next) goTo(next.id);
};

const goBack = (): void => {
  const back = STEPS[stepAt.value - 1];
  if (back) goTo(back.id);
};

const leaveDraft = (): void => {
  np.draft.ruleChoice = "left";
  goTo("create");
};

const allStarted = computed(() => np.creation?.leads.every((one) => one.state === "started"));
const missing = computed(() => np.creation?.leads.filter((one) => one.state === "failed") ?? []);
const started = computed(() => np.creation?.leads.filter((one) => one.state === "started").length ?? 0);

const headings: Record<Exclude<FlowStep, "rules">, () => { h2: string; sub: string; meta?: string }> = {
  folders: () => ({
    h2: "Which folders are this project?",
    sub: "One or more. You can add or remove a folder at any step, and later from the project's row.",
    ...(np.scanned.length > 1 ? { meta: ProjectDrafts.summaryOf(np.scanned) } : {}),
  }),
  face: () => ({ h2: "Name it, and give it a face", sub: "An image, an SVG or an emoji. Drop one on the square or pick from disk." }),
  domains: () => {
    const count = np.draft.domains.length;
    if (np.phase === "reading") return { h2: "Reading your folders", sub: "Haiku reads each one, then Opus proposes the domains. You can go back and finish the name while it works." };
    if (np.phase === "failed") return { h2: "Your folders are read", sub: "The last part did not finish, and nothing was lost." };
    if (np.phase === "proposing") return { h2: "Proposing your domains", sub: np.proposal?.isRetry ? "Trying again from the digests, which are kept." : "Opus has the digests and is working out how the work divides. You can still go back and change anything." };
    if (count === 1) return { h2: "One domain, yours to change", sub: `Everything in ${np.draft.name} sits in one place. Nothing is created yet.` };
    return { h2: `${count ? `${numberWord(count)} domains` : "Your domains"}, yours to change`, sub: `${np.draft.summary ? `${np.draft.summary} ` : ""}Nothing is created yet.` };
  },
  create: () => {
    if (!isCreating.value) return { h2: "Everything Create does", sub: "Nothing else is started. Teams come later, when you and a Domain Lead decide them." };
    if (missing.value.length) return { h2: `${numberWord(started.value)} of ${np.creation?.leads.length ?? 0} are online`, sub: `${np.draft.name} exists, and you can start the rest now or from their rows later.` };
    return { h2: `Creating ${np.draft.name}`, sub: "Your Domain Leads are joining their channels." };
  },
};

const heading = computed(() => (step === "rules" ? undefined : headings[step]()));
</script>

<template>
  <ProjectFrame close-tip="Close · esc. The draft stays in the tree" title="New project" @close="flow.close()">
    <template #steps>
      <span v-if="flow.isNarrow" class="count">
        <span class="count-n">{{ stepAt + 1 }} of {{ STEPS.length }}</span>{{ currentName }}
      </span>
      <nav v-else class="steps" aria-label="Steps">
        <template v-for="(one, at) in STEPS" :key="one.id">
          <span v-if="at" class="sep" aria-hidden="true" />
          <button
            class="step plain-button"
            type="button"
            :aria-current="at === stepAt ? 'step' : undefined"
            :data-at="at === stepAt ? 'now' : at < stepAt ? 'done' : 'later'"
            :disabled="at >= stepAt"
            @click="goTo(one.id)"
          >
            <span class="step-n">
              <Icon v-if="at < stepAt" name="check" :size="12" />
              <template v-else>{{ at + 1 }}</template>
            </span>
            {{ one.label }}
          </button>
        </template>
      </nav>
    </template>

    <div v-if="step === 'rules'" class="full"><ProjectStepRules /></div>
    <div v-else class="scroll">
      <div class="column">
        <div v-if="heading" class="said">
          <div class="said-top">
            <h2 class="h2">{{ heading.h2 }}</h2>
            <span v-if="heading.meta" class="meta">{{ heading.meta }}</span>
          </div>
          <p class="sub">{{ heading.sub }}</p>
        </div>
        <ProjectStepFolders v-if="step === 'folders'" />
        <ProjectStepFace v-else-if="step === 'face'" />
        <ProjectStepDomains v-else-if="step === 'domains'" />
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

    <template #foot>
      <Tooltip v-if="!isCreating" label="Add or remove a folder at any step">
        <Button
         
         
         
          size="sm"
         
          @click="isTrayOpen = !isTrayOpen"
          >{{ plural(np.draft.folders.length, "folder") }}</Button>
      </Tooltip>
      <span v-if="step !== 'domains' && isRunning && !isCreating" class="run">
        <span aria-hidden="true" class="spin breathe" />
        <span class="breathe">
          {{ np.phase === "reading" ? `Reading ${np.proposal?.reads.filter((one) => one.state === "read").length ?? 0} of ${np.proposal?.reads.length ?? 0} folders` : "Proposing your domains" }}
        </span>
      </span>
      <span class="grow" />
      <Tooltip v-if="hasLeft" label="The Domain Leads then start without it">
        <button class="quiet plain-button focusable" type="button" @click="leaveDraft">
          Leave it as a draft
        </button>
      </Tooltip>
      <Button v-if="stepAt > 0 && !isCreating" @click="goBack">Back</Button>
      <Button v-if="missing.length && !allStarted" @click="np.land()">Continue without {{ missing[0]?.title }}</Button>
      <Tooltip v-else :label="nextTip ?? ''" :open="nextTip ? undefined : false">
        <Button :disabled="!canContinue" @click="goNext">{{ nextLabel }}</Button>
      </Tooltip>
    </template>
  </ProjectFrame>
</template>

<style scoped>
.steps {
  @apply inline-flex flex-none items-center gap-0.5;
}

.sep {
  @apply h-px w-3.5 flex-none bg-line-strong;
}

.step {
  @apply inline-flex h-7 items-center gap-1.5 rounded-lg border-0 bg-transparent px-2 ink-text-caption font-medium whitespace-nowrap text-ink-secondary hover:bg-surface-raised;
}

.step[data-at="now"] {
  @apply font-medium text-ink;
}

.step[data-at="done"] {
  @apply font-medium text-ink;
}

.step-n {
  @apply box-border inline-flex size-4.5 flex-none items-center justify-center rounded-full border border-line-strong ink-text-meta font-medium text-ink-secondary;
}

.step[data-at="now"] .step-n {
  @apply border-0 bg-invert text-canvas;
}

.step[data-at="done"] .step-n {
  @apply border-ink text-ink;
}

.count {
  @apply flex-none ink-text-caption font-medium;
}

.count-n {
  @apply mr-2 ink-text-meta font-medium text-ink-secondary;
}

.scroll {
  @apply flex min-h-0 flex-1 justify-center overflow-y-auto px-6 pt-8 pb-4;
}

.column {
  @apply flex h-fit w-160 max-w-full flex-col gap-4.5;
}

.full {
  @apply min-h-0 flex-1;
}

.said {
  @apply flex flex-col gap-1.5;
}

.said-top {
  @apply flex items-baseline gap-2.5;
}

.h2 {
  @apply m-0 min-w-0 flex-1 ink-text-heading font-medium tracking-tight text-balance;
}

.meta {
  @apply flex-none ink-text-meta text-ink-secondary;
}

.sub {
  @apply m-0 ink-text-body text-ink-secondary text-pretty;
}

.tray {
  @apply absolute bottom-2 left-5 z-9 box-border flex w-110 flex-col rounded-md border border-line bg-surface-raised px-1 pt-1 pb-1.5 shadow-float;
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

.run {
  @apply inline-flex flex-none items-center gap-1.75 ink-text-caption font-medium;
}

.spin {
  @apply inline-block size-1.5 flex-none rounded-full bg-current;
}

.grow {
  @apply flex-1;
}

.quiet {
  @apply flex-none border-0 bg-transparent px-1 ink-text-caption font-medium whitespace-nowrap text-ink-secondary hover:text-ink;
}
</style>

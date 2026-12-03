<script lang="ts" setup>
import { Check } from "@lucide/vue";
import type { FolderRead, FolderReadState, ProjectProposal, ProposalPhase } from "~~/shared/types/project-proposal";

const { phase, proposal } = defineProps<{ phase: ProposalPhase; proposal?: ProjectProposal }>();

const reads = computed(() => proposal?.reads ?? []);
const readCount = computed(() => reads.value.filter((one) => one.state === "read").length);

const secondsOf = (ms = 0): number => Math.max(1, Math.round(ms / 1000));

const readLine = computed(() => {
  let files = 0;
  for (const one of reads.value) files += one.files;
  return `${plural(reads.value.length, "folder")}, ${plural(files, "file")}, ${secondsOf(proposal?.readMs)} seconds`;
});

const phases = computed(() => {
  const read =
    phase === "reading"
      ? `Reading ${readCount.value} of ${reads.value.length} folders`
      : `Read ${plural(reads.value.length, "folder")}`;
  const propose = proposal?.isRetry && phase === "proposing" ? "Proposing, second try" : "Proposing";
  const states = {
    reading: ["run", "wait"],
    proposing: ["done", "run"],
    failed: ["done", "wait"],
    ready: ["done", "done"],
  }[phase];
  return [
    { label: read, state: states[0] },
    { label: propose, state: states[1] },
    { label: "Yours to change", state: "wait" },
  ];
});

const progress = computed(() => {
  if (phase === "proposing") return 0.86;
  if (phase === "failed") return 0.74;
  return reads.value.length ? (readCount.value / reads.value.length) * 0.7 : 0.05;
});

const TEXTS: Record<FolderReadState, (read: FolderRead) => string> = {
  read: ({ digest }) => digest ?? "",
  reading: ({ file, name }) => `reading ${file ?? name}`,
  failed: () => "Could not read this one",
  waiting: () => "next",
};
</script>

<template>
  <div class="reading">
    <div class="phases">
      <template v-for="(one, at) in phases" :key="one.label">
        <span v-if="at" class="dash" aria-hidden="true" />
        <span class="phase" :data-state="one.state">
          <svg v-if="one.state === 'run'" class="spin spinner" viewBox="0 0 12 12" aria-hidden="true">
            <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="14 28" />
          </svg>
          <UiIcon v-else-if="one.state === 'done'" :icon="Check" size="xs" />
          {{ one.label }}
        </span>
      </template>
    </div>
    <span class="track" aria-hidden="true"><span class="bar" :style="{ transform: `scaleX(${progress})` }" /></span>

    <div v-if="phase === 'reading'" class="list" role="list">
      <div v-for="read in reads" :key="read.path" class="read" role="listitem">
        <span class="dot" aria-hidden="true">
          <UiIcon v-if="read.state === 'read'" :icon="Check" size="xs" />
          <svg v-else-if="read.state === 'reading'" class="spin spinner" viewBox="0 0 12 12">
            <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="14 28" />
          </svg>
          <span v-else class="circle" />
        </span>
        <span class="name" :data-on="read.state !== 'waiting'">{{ read.name }}</span>
        <span class="text" :class="{ shimmer: read.state === 'reading' }">{{ TEXTS[read.state](read) }}</span>
        <span v-if="read.state === 'read'" class="count">{{ plural(read.files, "file") }}</span>
      </div>
    </div>
    <span v-else-if="reads.length" class="done">{{ readLine }}</span>
  </div>
</template>

<style scoped>
.reading {
  @apply flex flex-col gap-3;
}

.phases {
  @apply flex items-center gap-2 ink-text-meta font-medium tracking-wider text-ink-secondary;
}

.dash {
  @apply h-px w-4.5 flex-none bg-line-strong;
}

.phase {
  @apply inline-flex flex-none items-center gap-1.5 text-ink;
}

.phase[data-state="wait"] {
  @apply text-ink-tertiary;
}

.spin {
  @apply size-2.75 flex-none text-ink;
}

.track {
  @apply relative block h-0.5 rounded-full bg-line;
}

.bar {
  @apply absolute inset-y-0 left-0 w-full origin-left rounded-full bg-invert transition-transform duration-base ease-out;
}

.list {
  @apply flex flex-col overflow-hidden rounded-lg border border-line;
}

.read {
  @apply flex min-h-9 items-center gap-2.5 border-t border-line pr-3.5 pl-3 first:border-t-0;
}

.dot {
  @apply inline-flex size-3 flex-none items-center justify-center text-ink-tertiary;
}

.circle {
  @apply size-1.75 rounded-full border border-line-strong;
}

.name {
  @apply w-23 flex-none truncate ink-text-caption font-medium text-ink-secondary;
}

.name[data-on="true"] {
  @apply text-ink;
}

.text {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.count {
  @apply flex-none ink-text-meta text-ink-tertiary;
}

.done {
  @apply self-start ink-text-caption font-medium text-ink-secondary;
}
</style>

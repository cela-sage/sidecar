<script lang="ts" setup>
import { useIntervalFn } from "@vueuse/core";
import type { Size } from "~/utils/project";

const { isOver, room } = defineProps<{ isOver: boolean; room: Size }>();

const np = $newProject();
const proposal = $projectProposal();

// How long either part takes is anybody's guess, so the line heads for the end of the part it is in and slows down.
const READ_SHARE = 0.5;
const FACT_MS = 2600;
const TOP = { least: 56, share: 1 / 3, up: 140 };

const reads = computed(() => proposal.made?.reads ?? []);
const isDone = computed(() => proposal.phase === "ready");
const isProposing = computed(() => proposal.phase === "proposing" || isDone.value);
const top = computed(() => Math.max(TOP.least, room.height * TOP.share - TOP.up));

const share = computed(() => {
  if (isDone.value) return 1;
  if (isProposing.value) return 0.95;
  const { length } = np.scanned;
  const read = reads.value.filter(({ state }) => state === "failed" || state === "read").length;
  return (READ_SHARE * Math.min(length, read + 0.9)) / Math.max(1, length);
});

const turn = ref(0);
useIntervalFn(() => (turn.value += 1), FACT_MS);

// What each folder is comes first, then what is in it, one line at a time for as long as the wait is.
const facts = computed(() => {
  const read = reads.value.filter((one) => one.state === "read");
  const isMany = np.scanned.length > 1;
  const what = read.flatMap(({ digest, name }) => (digest ? [isMany ? `${name}: ${digest}` : digest] : []));
  return [...what, ...read.flatMap(({ notes = "" }) => notes.split("\n"))]
    .map((fact) => fact.replace(/^[-*\s]+/, "").trim())
    .filter(Boolean);
});
const line = computed(() => {
  const fact = facts.value[turn.value % (facts.value.length || 1)];
  if (fact) return asSentence(fact);
  const now = reads.value.findLast((one) => one.state === "reading");
  return now?.file ? `${now.name}/${now.file}` : now?.name;
});
</script>

<template>
  <div class="reading" :data-over="isOver" :style="{ '--top': `${top}px` }">
    <ProjectTitle :at="0.2" :text="isProposing ? 'Dividing the work.' : 'Reading your folders.'" />
    <span
      class="track ink-cue ink-in"
      aria-label="How far the reading is"
      :aria-valuenow="Math.round(share * 100)"
      role="progressbar"
      :style="{ '--at': 0.35 }"
    >
      <span class="bar" :data-slow="!isDone" :style="{ '--share': share }" />
    </span>
    <span class="line">
      <Transition name="fact" mode="out-in">
        <span :key="line" class="fact">{{ line }}</span>
      </Transition>
    </span>
  </div>
</template>

<style scoped>
.reading {
  @apply absolute inset-x-6 top-(--top) flex flex-col items-center gap-3 transition-opacity duration-base ease-out;
}

.reading[data-over="true"] {
  @apply opacity-0;
}

.track {
  @apply mt-3 block h-0.5 w-60 flex-none overflow-hidden rounded-full bg-line;
}

.bar {
  @apply block size-full origin-left scale-x-(--share) rounded-full bg-invert transition-transform duration-travel ease-out;
}

.bar[data-slow="true"] {
  transition-duration: 24s;
}

.line {
  @apply flex h-12 max-w-170 justify-center text-center ink-text-heading font-normal text-ink-secondary;
}

.fact {
  @apply line-clamp-2 text-balance;
}

.fact-enter-active {
  @apply transition-[translate,opacity] duration-slow ease-out;
}

.fact-leave-active {
  @apply transition-opacity duration-quick ease-out;
}

.fact-enter-from {
  @apply translate-y-2 opacity-0;
}

.fact-leave-to {
  @apply opacity-0;
}
</style>

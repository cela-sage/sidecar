<script lang="ts" setup>
import { Button, ErrorLine, Film } from "@cela/design";
import { useIntervalFn } from "@vueuse/core";
import type { Spot } from "~/composables/project";
import type { Size } from "~/utils/project";

const { size, spots } = defineProps<{ size: Size; spots: Record<string, Spot> }>();
const emit = defineEmits<{ end: []; own: [] }>();

const np = $newProject();
const proposal = $projectProposal();
const isReduced = Motion.isReduced();
const isLeaving = ref(false);

const folders = np.scanned.map(({ name, path }) => ({ from: spots[`folder:${path}`]?.at, name, path }));
const dock = spots["Chief of Staff"]?.at ?? [size.width / 2, size.height];

const reads = computed(() => proposal.made?.reads ?? []);
const states = computed(() =>
  folders.map(({ path }) => reads.value.find((one) => one.path === path)?.state ?? "waiting"),
);
const isDone = computed(() => proposal.phase === "ready");
const isFailed = computed(() => proposal.phase === "failed");
const isProposing = computed(() => proposal.phase === "proposing" || isDone.value);

// The pace outlives a redraw, and a second try starts a film of its own.
const filmed = (): ((root: HTMLElement) => ReturnType<typeof ProjectFilms.reading>) => {
  const pace = readingPace({
    count: folders.length,
    onEnd: () => emit("end"),
    onLeave: () => (isLeaving.value = true),
  });
  const statesOf = (): ReturnType<Parameters<typeof ProjectFilms.reading>[1]["statesOf"]> => ({
    isDone: isDone.value,
    reads: states.value,
  });
  return (root) => ProjectFilms.reading(root, { dock, folders, pace, statesOf });
};
const make = shallowRef(filmed());
watch(isFailed, (failed) => {
  if (!failed) make.value = filmed();
});

// How long either part takes is anybody's guess, so the line heads for the end of the part it is in and slows down.
const READ_SHARE = 0.5;
const share = computed(() => {
  if (isDone.value) return 1;
  if (isProposing.value) return 0.95;
  const read = states.value.filter((one) => one === "failed" || one === "read").length;
  return (READ_SHARE * Math.min(folders.length, read + 0.9)) / Math.max(1, folders.length);
});

const FACT_MS = 2600;
const turn = ref(0);
useIntervalFn(() => (turn.value += 1), FACT_MS);

// What each folder is comes first, then what is in it, one line at a time for as long as the wait is.
const facts = computed(() => {
  const read = reads.value.filter((one) => one.state === "read");
  const what = read.flatMap(({ digest, name }) => (digest ? [folders.length > 1 ? `${name}: ${digest}` : digest] : []));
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
const title = computed(() => {
  if (isFailed.value) return "The reading stopped.";
  return isProposing.value ? "Dividing the work." : "Reading your folders.";
});

watch(
  isDone,
  (done) => {
    if (done && isReduced) emit("end");
  },
  { immediate: true },
);
</script>

<template>
  <div class="reading" :style="{ '--top': `${Chart.readingTop(size)}px` }">
    <div class="words" :data-leaving="isLeaving">
      <ProjectTitle :at="0.2" :text="title" />
      <div v-if="isFailed" class="failed">
        <ErrorLine :text="asSentence(proposal.failure ?? 'The last part did not finish')" />
        <div class="ways">
          <Button size="sm" @click="proposal.retry()">Try again</Button>
          <Button size="sm" variant="ghost" @click="emit('own')">Write the domains yourself</Button>
        </div>
      </div>
      <div v-else class="progress ink-cue ink-in" :style="{ '--at': 0.35 }">
        <span
          class="track"
          aria-label="How far the reading is"
          :aria-valuenow="Math.round(share * 100)"
          role="progressbar"
        >
          <span class="bar" :data-slow="!isDone" :style="{ '--share': share }" />
        </span>
        <span class="line">
          <Transition name="fact" mode="out-in"
            ><span :key="line" class="fact">{{ line }}</span></Transition
          >
        </span>
      </div>
    </div>
    <Film v-if="!isReduced && !isFailed" class="film" :make="make" />
  </div>
</template>

<style scoped>
.reading {
  @apply absolute inset-0;
}

.words {
  @apply absolute inset-x-6 top-(--top) transition-opacity duration-base ease-out;
}

.words[data-leaving="true"] {
  @apply opacity-0;
}

.progress,
.failed {
  @apply absolute inset-x-0 top-18.5 flex flex-col items-center gap-3;
}

.ways {
  @apply flex items-center gap-2;
}

.track {
  @apply block h-0.5 w-60 overflow-hidden rounded-full bg-line;
}

.bar {
  @apply block size-full origin-left scale-x-(--share) rounded-full bg-invert transition-transform duration-travel ease-out;
}

.bar[data-slow="true"] {
  transition-duration: 24s;
}

.line {
  @apply flex h-5 max-w-full justify-center ink-text-body text-ink-secondary;
}

.fact {
  @apply truncate;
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

.film {
  @apply pointer-events-none absolute inset-0;
}
</style>

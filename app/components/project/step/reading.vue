<script lang="ts" setup>
import { Button, ErrorLine, Film } from "@cela/design";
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

// How long the proposal takes is anybody's guess, so past the reading the line only slows down.
const share = computed(() => {
  if (isDone.value) return 1;
  if (isProposing.value) return 0.95;
  const read = states.value.filter((one) => one === "failed" || one === "read").length;
  return 0.04 + (0.66 * read) / Math.max(1, folders.length);
});

const line = computed(() => {
  if (isProposing.value) return "Proposing how the work divides";
  const now = reads.value.findLast((one) => one.state === "reading");
  if (!now) return "Reading your folders";
  return now.file ? `${now.name}/${now.file}` : now.name;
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
      <ProjectTitle :at="0.2" :text="isFailed ? 'The reading stopped.' : 'Reading your folders.'" />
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
          <span class="bar" :data-slow="isProposing && !isDone" :style="{ '--share': share }" />
        </span>
        <span class="line" role="status">{{ line }}</span>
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
  transition-duration: 40s;
}

.line {
  @apply max-w-full truncate ink-text-meta text-ink-secondary;
}

.film {
  @apply pointer-events-none absolute inset-0;
}
</style>

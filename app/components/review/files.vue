<script lang="ts" setup>
import { Check, X } from "@lucide/vue";
import type { ReviewRowRejected } from "~/utils/review";
import type { TreeEntry } from "~~/shared/types/tree";

const review = useReview();
const emit = defineEmits<{ rejected: [at: ReviewRowRejected] }>();

const byPath = computed(() => new Map((review.snapshot.value?.files ?? []).map((file) => [file.path, file])));
const tree = usePathsTree(() => [...byPath.value.keys()]);
const isIdle = computed(() => !!review.snapshot.value?.live && !review.busy.value);

const toneOf = (entry: TreeEntry): string | undefined => {
  const file = byPath.value.get(entry.path);
  if (!file) return undefined;
  if (file.isDeleted) return "deleted";
  return file.isNew ? "added" : "modified";
};

const countOf = (path: string): number => {
  return Review.under(review.snapshot.value?.files ?? [], path).length;
};

const whatOf = (entry: TreeEntry): string => {
  return entry.kind === "dir" ? `the ${plural(countOf(entry.path), "file")} in ${entry.name}/` : entry.name;
};

// The first press only arms, so the composer waits for the one that rejects.
const reject = (event: MouseEvent, path: string): void => {
  const isConfirmed = review.confirming.value === path;
  const count = countOf(path);
  void review.decideUnder(path, false);
  if (isConfirmed) emit("rejected", { event, path, count });
};
</script>

<template>
  <div data-region="review-files-list">
    <FileTree
      :key="review.snapshot.value?.key"
      has-guides
      is-open-by-default
      :pinned="review.confirming.value"
      :selected="review.file.value?.path"
      :source="tree"
      :tone-of="toneOf"
      @select="review.selected.value = $event"
    >
      <template #actions="{ entry }">
        <span class="pill" :data-armed="review.confirming.value === entry.path">
          <span v-if="entry.kind === 'dir' && review.confirming.value !== entry.path" class="count mono-meta">{{
            countOf(entry.path)
          }}</span>
          <UiIconButton
            :aria-label="`Approve ${whatOf(entry)}`"
            :data-tip="`Approve ${whatOf(entry)}`"
            :disabled="!isIdle"
            :icon="Check"
            icon-size="xs"
            size="xs"
            tone="success"
            @click="review.decideUnder(entry.path, true)"
          />
          <span v-if="review.confirming.value === entry.path" class="ask">
            Reject {{ entry.kind === "dir" ? countOf(entry.path) : "it" }}?
          </span>
          <UiIconButton
            :aria-label="`${review.confirming.value === entry.path ? 'Press again to reject' : 'Reject'} ${whatOf(entry)}`"
            :data-tip="review.confirming.value === entry.path ? 'Press again to reject' : 'Reject, then say why'"
            :disabled="!isIdle"
            :icon="X"
            icon-size="xs"
            size="xs"
            tone="destructive"
            :variant="review.confirming.value === entry.path ? 'filled' : 'ghost'"
            @click="reject($event, entry.path)"
          />
        </span>
      </template>
    </FileTree>
  </div>
</template>

<style scoped>
.pill {
  @apply decision-pill;
}

.pill[data-armed="true"] {
  @apply border-danger bg-surface-raised;
}

.count {
  @apply py-0 pr-1 pl-1.5 text-ink-secondary normal-case tabular-nums;
}

.ask {
  @apply ink-text-meta font-medium py-0 pr-0.5 pl-1 whitespace-nowrap text-danger;
}
</style>

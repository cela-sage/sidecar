<script lang="ts" setup>
import type * as MonacoApi from "monaco-editor";
import type { ReviewChange } from "~~/shared/types/review";

interface HunkAt {
  change: number;
  top: number;
}

const {
  changes,
  diff,
  height = Infinity,
  isBare = false,
} = defineProps<{
  changes: ReviewChange[];
  diff: MonacoApi.editor.IStandaloneDiffEditor;
  height?: number;
  isBare?: boolean;
}>();

defineSlots<{ default: (props: { change: number }) => unknown }>();

const LINE_HEIGHT = 18;
const sides = [diff.getOriginalEditor(), diff.getModifiedEditor()] as const;
const [original, modified] = sides;
const hunks = ref<HunkAt[]>([]);
const left = ref(0);

const place = (): void => {
  left.value = original.getLayoutInfo().width;
  hunks.value = changes.map(({ newEnd, newStart, oldStart }, change) => {
    const [pane, line] = newEnd > newStart ? [modified, newStart + 1] : [original, oldStart + 1];
    return { change, top: pane.getTopForLineNumber(line) - pane.getScrollTop() };
  });
};

const listeners = [
  diff.onDidUpdateDiff(place),
  ...sides.flatMap((side) => [
    side.onDidScrollChange(place),
    side.onDidLayoutChange(place),
    side.onDidContentSizeChange(place),
  ]),
];

watch(() => changes, place, { immediate: true });

onBeforeUnmount(() => {
  for (const listener of listeners) listener.dispose();
});
</script>

<template>
  <div v-if="hunks.length" class="hunks" :style="{ left: `${left}px` }">
    <div
      v-for="hunk in hunks"
      v-show="hunk.top > -LINE_HEIGHT && hunk.top < height"
      :key="hunk.change"
      class="hunk"
      :data-bare="isBare"
      :style="{ top: `${hunk.top}px` }"
    >
      <slot :change="hunk.change" />
    </div>
  </div>
</template>

<style scoped>
.hunks {
  @apply pointer-events-none absolute inset-y-0 right-auto left-0 w-0;
}

.hunk {
  @apply pointer-events-auto absolute z-5;
}

.hunk[data-bare="false"] {
  @apply right-1 decision-pill;
}

.hunk[data-bare="true"] {
  @apply left-0;
}
</style>

<script lang="ts" setup>
import { Checkbox } from "@cela/design";
import type * as MonacoApi from "monaco-editor";
import type { PickBox, PickPress } from "~/utils/editor/code/picks";
import type { ReviewChange } from "~~/shared/types/review";

const { boxes, changes, diff } = defineProps<{
  boxes: PickBox[];
  changes: ReviewChange[];
  diff: MonacoApi.editor.IStandaloneDiffEditor;
}>();

const emit = defineEmits<{ box: [press: PickPress] }>();

const removed = computed(() => changes.filter((one) => one.newStart === one.newEnd));

const boxOf = (at: number): PickBox | undefined => {
  const line = (removed.value[at]?.oldStart ?? -1) + 1;
  return boxes.find((one) => !one.isLine && one.line === line);
};

const press = (at: number): void => {
  const box = boxOf(at);
  if (box) emit("box", { isOn: box.state !== "on", lines: [box.line] });
};
</script>

<template>
  <DiffSeam v-slot="{ change }" :changes="removed" :diff="diff" is-bare>
    <span v-if="boxOf(change)" class="place">
      <Checkbox
        :checked="boxOf(change)?.state === 'on'"
        label="Commit this removal"
        :mixed="boxOf(change)?.state === 'mix'"
        @click="press(change)"
      />
    </span>
  </DiffSeam>
</template>

<style scoped>
.place {
  @apply flex size-5.5 items-center justify-center;
}
</style>

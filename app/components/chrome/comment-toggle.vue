<script lang="ts" setup>
import type { ActionShape } from "~/components/chrome/action.vue";

const { shape } = defineProps<{ shape: ActionShape }>();

const chrome = useChrome();
const task = $task();
const artifact = $artifact();

const toggle = (): void => {
  if (artifact.isWriting) artifact.note?.();
  else if (chrome.comment.armed.value) chrome.comment.disarm();
  else chrome.comment.arm();
};

const tip = computed(() => {
  if (artifact.isWriting) return "Comment on the selection, or on the block the caret is in · {cmd shift K}";
  return task.isEditing
    ? "Pick anything · hold {C}, {alt} for the box around it, {esc} to stop. While you edit, {cmd shift K} tunes"
    : "Pick anything · {cmd shift K} or hold {C}, {alt} for the box around it, {esc} to stop";
});
</script>

<template>
  <ChromeAction
    data-region="comment-arm"
    icon="messagePlus"
    :is-on="chrome.comment.armed.value && !artifact.isWriting"
    :label="shape === 'inset' ? undefined : 'Comment'"
    :shape="shape"
    :tip="tip"
    @click="toggle"
  />
</template>

<script lang="ts" setup>
import type { ActionShape } from "~/components/chrome/action.vue";

const { shape } = defineProps<{ shape: ActionShape }>();

const chrome = useChrome();
const task = $task();

const toggle = (): void => {
  if (chrome.comment.armed.value) chrome.comment.disarm();
  else chrome.comment.arm();
};
</script>

<template>
  <ChromeAction
    data-region="comment-arm"
    icon="messagePlus"
    :is-on="chrome.comment.armed.value"
    :label="shape === 'inset' ? undefined : 'Comment'"
    :shape="shape"
    :tip="
      task.isEditing
        ? 'Pick anything · hold {C}, {alt} for the box around it, {esc} to stop. While you edit, {cmd shift K} tunes'
        : 'Pick anything · {cmd shift K} or hold {C}, {alt} for the box around it, {esc} to stop'
    "
    @click="toggle"
  />
</template>

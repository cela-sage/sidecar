<script lang="ts" setup>
import type { TaskMeta } from "~/utils/tasks";

const { meta } = defineProps<{ meta: TaskMeta }>();

const task = $task();
const chrome = useChrome();
const button = useTemplateRef<HTMLButtonElement>("button");
const picker = ref<HTMLElement>();

const toggle = (): void => {
  picker.value = picker.value ? undefined : (button.value ?? undefined);
};

const pick = async (emoji: string): Promise<void> => {
  picker.value = undefined;
  await $fetch("/api/cli/domain/emoji", { body: { session: "", given: meta.slug, emoji }, method: "POST" }).catch(
    (error: unknown) => chrome.toast(failReason(error) ?? "The emoji was not changed", "destructive"),
  );
  await task.readTasks();
};
</script>

<template>
  <button
    ref="button"
    class="emoji plain-button focusable"
    type="button"
    data-tip="Change the domain's emoji"
    :aria-label="`Change the emoji of ${meta.title}`"
    @click.stop="toggle"
  >
    {{ Workstreams.emojiOf(meta.task) }}
  </button>
  <LazyChannelEmojiPicker v-if="picker" :anchor="picker" @close="picker = undefined" @pick="pick" />
</template>

<style scoped>
.emoji {
  @apply inline-flex size-4.5 flex-none items-center justify-center rounded-sm border-0 bg-transparent p-0 typo-caption text-muted;
}

@media (hover: hover) and (pointer: fine) {
  .emoji:hover {
    @apply bg-sunken;
  }
}
</style>

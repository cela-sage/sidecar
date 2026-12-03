<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { TaskMeta } from "~/utils/tasks";

const { meta } = defineProps<{ meta: TaskMeta }>();

const task = $task();
const flow = $projectFlow();
const chrome = useChrome();
const button = useTemplateRef<HTMLButtonElement>("button");
const isPicking = computed(() => flow.pickingEmojiFor === meta.slug);

const toggle = (): void => {
  flow.pickingEmojiFor = isPicking.value ? undefined : meta.slug;
};

const pick = async (emoji: string): Promise<void> => {
  flow.pickingEmojiFor = undefined;
  await $fetch("/api/cli/domain/emoji", { body: { session: "", given: meta.slug, emoji }, method: "POST" }).catch(
    (error: unknown) => chrome.toast(failReason(error) ?? "The emoji was not changed", "destructive"),
  );
  await task.readTasks();
};
</script>

<template>
  <Tooltip label="Change the domain's emoji">
    <button
      ref="button"
      class="emoji plain-button focusable"
      type="button"
      :aria-label="`Change the emoji of ${meta.title}`"
      @click.stop="toggle"
    >
      {{ Workstreams.emojiOf(meta.task) }}
    </button>
  </Tooltip>
  <LazyChannelEmojiPicker
    v-if="isPicking && button"
    :anchor="button"
    @close="flow.pickingEmojiFor = undefined"
    @pick="pick"
  />
</template>

<style scoped>
.emoji {
  @apply inline-flex size-4.5 flex-none items-center justify-center rounded-sm border-0 bg-transparent p-0 ink-text-caption text-ink-secondary;
}

@media (hover: hover) and (pointer: fine) {
  .emoji:hover {
    @apply bg-surface-raised;
  }
}
</style>

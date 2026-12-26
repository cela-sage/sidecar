<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import type { TaskRow } from "~~/shared/types/conversation/background";

const { conversation } = defineProps<{ conversation: string }>();
const emit = defineEmits<{ close: [] }>();

const dock = $dock();
const { presence } = $conversation();

const {
  data: tasks,
  isLoaded,
  refresh: load,
} = useApi(() => api.background.tasks(conversation), { default: () => [], immediate: false });
const { failed, sinceRead, stop, stopping, tried } = useBackgroundStop(() => conversation, load);

const isLive = ({ isRunning, isStopped }: TaskRow): boolean => isRunning && !isStopped && !presence.isOffline;

const statusOf = (task: TaskRow): string => {
  if (task.isStopped) return "Stopped";
  return isLive(task) ? "Running" : "Ended";
};

const msOf = (task: TaskRow): number => task.ms + (isLive(task) ? sinceRead.value : 0);

const open = async ({ id }: TaskRow): Promise<void> => {
  tried(id);
  const failed = await dock
    .openAgentShell(conversation, id)
    .catch(() => "Its output did not open in Run. Open it from the dock's Run panel.");
  if (failed) tried(id, failed);
};
</script>

<template>
  <CommandSheetFrame meta="this session" title="Tasks" @close="emit('close')">
    <template #head>
      <span class="line">What this conversation started in the background, each with its output in Run.</span>
    </template>

    <CommandSheetNote v-if="!isLoaded">Reading this conversation's tasks</CommandSheetNote>
    <CommandSheetNote v-else-if="!tasks.length">Nothing runs in the background.</CommandSheetNote>
    <CommandSheetBody v-else>
      <CommandSheetRow
        v-for="task in tasks"
        :key="task.id"
        :aria-label="`Open the output of ${task.description ?? task.command} in Run`"
        class="task focusable"
        :is-mono="!task.description"
        is-sub-mono
        :look="isLive(task) ? 'running' : 'asleep'"
        :name="task.description ?? task.command"
        role="button"
        :status="statusOf(task)"
        :sub="task.description ? task.command : undefined"
        :tag="task.description ? When.elapsed(msOf(task)) : undefined"
        tabindex="0"
        @click="open(task)"
        @keydown.enter.self.prevent="open(task)"
        @keydown.space.self.prevent="open(task)"
      >
        <template #end>
          <Button v-if="isLive(task)" :disabled="stopping === task.id" size="sm" @click.stop="stop(task.id)">
            Stop
          </Button>
        </template>
        <ErrorLine v-if="failed[task.id]" class="failed" :text="failed[task.id] ?? ''" />
        <span v-else-if="isLive(task) && !task.description" class="said" role="status">
          Its description comes when this turn ends.
        </span>
      </CommandSheetRow>
    </CommandSheetBody>
  </CommandSheetFrame>
</template>

<style scoped>
.failed {
  @apply px-2 pb-2;
}

.task {
  @apply cursor-pointer;
}

.line {
  @apply ink-text-caption text-pretty text-ink-secondary;
}

.said {
  @apply px-2 pb-2 ink-text-caption text-pretty text-ink-secondary;
}
</style>

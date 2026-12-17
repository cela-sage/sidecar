<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import { useIntervalFn } from "@vueuse/core";
import type { StopDone, TaskRow } from "~~/shared/types/background";

const { conversation } = defineProps<{ conversation: string }>();
const emit = defineEmits<{ close: [] }>();

const POLL_MS = 2000;

const dock = $dock();
const presence = $presence();

const tasks = ref<TaskRow[]>();
const stopping = ref<string>();
const failed = ref<Partial<Record<string, string>>>({});

// A row's own failure stays under it, and goes once that row is tried again.
const tried = (id: string, failure?: string): void => {
  failed.value = { ...failed.value, [id]: failure };
};

const base = computed(() => `/api/sessions/${encodeURIComponent(conversation)}/background`);

const load = async (): Promise<void> => {
  tasks.value = await $fetch<TaskRow[]>(`${base.value}/tasks`).catch(() => tasks.value ?? []);
};

onMounted(load);
useIntervalFn(load, POLL_MS);

const isLive = ({ isRunning, isStopped }: TaskRow): boolean => isRunning && !isStopped && !presence.isOffline;

const statusOf = (task: TaskRow): string => {
  if (task.isStopped) return "Stopped";
  return isLive(task) ? "Running" : "Ended";
};

const open = async ({ id }: TaskRow): Promise<void> => {
  tried(id);
  const failed = await dock
    .openAgentShell(conversation, id)
    .catch(() => "Its output did not open in Run. Open it from the dock's Run panel.");
  if (failed) tried(id, failed);
};

const stop = async ({ id }: TaskRow): Promise<void> => {
  tried(id);
  stopping.value = id;
  const { deny } = await $fetch<StopDone>(`${base.value}/${encodeURIComponent(id)}/stop`, { method: "POST" }).catch(
    (error: unknown): StopDone => ({ deny: failReason(error) ?? "It did not stop" }),
  );
  stopping.value = undefined;
  if (deny) tried(id, withNextStep(deny, "Press Stop again in a moment."));
  await load();
};
</script>

<template>
  <ConversationSheetFrame meta="this session" title="Tasks" @close="emit('close')">
    <template #head>
      <span class="line">What this conversation started in the background, each with its output in Run.</span>
    </template>

    <ConversationSheetNote v-if="!tasks">Reading this conversation's tasks</ConversationSheetNote>
    <ConversationSheetNote v-else-if="!tasks.length">Nothing runs in the background.</ConversationSheetNote>
    <ConversationSheetBody v-else>
      <ConversationSheetRow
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
        :tag="task.description ? SheetTime.span(task.ms) : undefined"
        tabindex="0"
        @click="open(task)"
        @keydown.enter.self.prevent="open(task)"
        @keydown.space.self.prevent="open(task)"
      >
        <template #end>
          <Button v-if="isLive(task)" :disabled="stopping === task.id" size="sm" @click.stop="stop(task)">Stop</Button>
        </template>
        <ErrorLine v-if="failed[task.id]" class="failed" :text="failed[task.id] ?? ''" />
        <span v-else-if="isLive(task) && !task.description" class="said" role="status">
          Its description comes when this turn ends.
        </span>
      </ConversationSheetRow>
    </ConversationSheetBody>
  </ConversationSheetFrame>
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

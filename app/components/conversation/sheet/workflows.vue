<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";
import { useIntervalFn } from "@vueuse/core";
import type { LiveWorkflow, RunLook, StopDone, WorkflowList, WorkflowRun } from "~~/shared/types/background";

const { conversation } = defineProps<{ conversation: string }>();
const emit = defineEmits<{ close: [] }>();

const POLL_MS = 2000;
const LOOK: Record<RunLook, { look: "running" | "good" | "failed" | "asleep"; word: string }> = {
  running: { look: "running", word: "Running" },
  completed: { look: "good", word: "Finished" },
  failed: { look: "failed", word: "Failed" },
  killed: { look: "asleep", word: "Stopped" },
};

const list = ref<WorkflowList>();
const opened = ref<string>();
const stopping = ref<string>();
const failed = ref<Partial<Record<string, string>>>({});

const base = computed(() => `/api/sessions/${encodeURIComponent(conversation)}/background`);
const isNone = computed(() => !!list.value && !list.value.live.length && !list.value.earlier.length);

const load = async (): Promise<void> => {
  list.value = await $fetch<WorkflowList>(`${base.value}/workflows`).catch(
    () => list.value ?? { earlier: [], live: [] },
  );
};

onMounted(load);
useIntervalFn(load, POLL_MS);

const liveLook = ({ isStopped }: LiveWorkflow): (typeof LOOK)[RunLook] => LOOK[isStopped ? "killed" : "running"];

const liveTag = ({ agents, ms }: LiveWorkflow): string | undefined =>
  agents ? `${agents} agents so far · ${SheetTime.span(ms)}` : undefined;

const earlierTag = ({ at, agents, ms }: WorkflowRun): string =>
  `${SheetTime.dayOf(at)} · ${agents} agents · ${SheetTime.span(ms)}`;

// A Stop that failed says so under its workflow, and goes once Stop is pressed again.
const stop = async (taskId: string): Promise<void> => {
  failed.value = { ...failed.value, [taskId]: undefined };
  stopping.value = taskId;
  const { deny } = await $fetch<StopDone>(`${base.value}/${encodeURIComponent(taskId)}/stop`, {
    method: "POST",
  }).catch((error: unknown): StopDone => ({ deny: failReason(error) ?? "It did not stop" }));
  stopping.value = undefined;
  if (deny) failed.value = { ...failed.value, [taskId]: withNextStep(deny, "Press Stop again in a moment.") };
  await load();
};
</script>

<template>
  <ConversationSheetFrame meta="this project" title="Workflows" @close="emit('close')">
    <ConversationSheetNote v-if="!list">Reading this conversation's workflows</ConversationSheetNote>
    <ConversationSheetNote v-else-if="isNone">No workflow ran in this project.</ConversationSheetNote>
    <ConversationSheetBody v-else>
      <template v-if="list.live.length">
        <ConversationSheetGroup :count="list.live.length" title="This conversation" />
        <ConversationSheetRow
          v-for="(flow, at) in list.live"
          :key="flow.taskId ?? at"
          :look="liveLook(flow).look"
          :name="flow.name ?? 'A workflow'"
          :status="liveLook(flow).word"
          :sub="flow.name ? flow.summary : undefined"
          :tag="liveTag(flow)"
        >
          <template #end>
            <Tooltip
              v-if="!flow.isStopped"
              label="You can stop it when this turn ends"
              :open="flow.taskId ? false : undefined"
            >
              <Button
                :aria-disabled="!flow.taskId"
                :disabled="stopping === flow.taskId"
                size="sm"
                @click="flow.taskId && stop(flow.taskId)"
              >
                Stop
              </Button>
            </Tooltip>
          </template>
          <ErrorLine v-if="flow.taskId && failed[flow.taskId]" class="failed" :text="failed[flow.taskId] ?? ''" />
          <span v-else-if="!flow.taskId" class="said" role="status">Its name and Stop come when this turn ends.</span>
          <ConversationSheetPhases v-if="flow.phases.length" is-live :phases="flow.phases" />
        </ConversationSheetRow>
      </template>
      <template v-if="list.earlier.length">
        <ConversationSheetGroup :count="list.earlier.length" title="Earlier in this project" />
        <ConversationSheetRow
          v-for="run in list.earlier"
          :key="run.id"
          class="run"
          :look="LOOK[run.look].look"
          :name="run.name"
          :status="LOOK[run.look].word"
          :sub="run.summary"
          :tag="earlierTag(run)"
          :tone="opened === run.id ? 'open' : undefined"
          @click="opened = opened === run.id ? undefined : run.id"
        >
          <template v-if="opened === run.id">
            <span v-if="run.error" class="said" data-look="failed" role="status">{{ run.error }}</span>
            <ConversationSheetPhases :phases="run.phases" />
          </template>
        </ConversationSheetRow>
      </template>
    </ConversationSheetBody>
  </ConversationSheetFrame>
</template>

<style scoped>
.failed {
  @apply px-2 pb-2;
}

.run {
  @apply cursor-pointer;
}

.said {
  @apply px-2 pb-2 ink-text-caption text-pretty text-ink-secondary;
}

.said[data-look="failed"] {
  @apply text-danger;
}
</style>

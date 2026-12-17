<script lang="ts" setup>
import { ErrorLine, Tabs, type Tab } from "@cela/design";
import type { TaskState } from "~~/shared/types/workstream/state";
import type { TaskLook, TaskMeta, TaskStep } from "~/utils/workstream/look";
import type { TaskStory } from "~/utils/workstream/timeline";

const { meta, status, story = {} } = defineProps<{ meta: TaskMeta; status: TaskState; story?: TaskStory }>();

const LIVE = new Set<string>(["running", "waiting", "needs", "archived"]);

const task = $task();
const tree = useOrgTree();
const moving = ref<TaskState>();
const failure = ref<string>();

const isShown = ({ state }: TaskStep): boolean =>
  !state || !Workstreams.closes(state) || !Workstreams.neverCloses(meta.task);
const steps = computed(() => Tasks.stepsOf(status, story).filter(isShown));
const online = computed(() => Org.onlineOf(Org.taskIn(tree.value, meta.slug)?.leads ?? []).length);
const isLive = (kind: string): kind is TaskLook => LIVE.has(kind);
const isHeld = (step: TaskStep): boolean => !!step.state && Workstreams.isArchived(step.state) && !!online.value;
const canMove = (step: TaskStep): step is TaskStep & { state: TaskState } =>
  !!step.state && step.state !== meta.task.state && step.state !== "unassigned" && !!meta.task.project && !isHeld(step);

const tipOf = (step: TaskStep): string => {
  if (isHeld(step) && step.state !== meta.task.state) return "Take its agents offline first";
  if (canMove(step)) return `Move it to ${step.label} · ${step.tip}`;
  if (step.state && step.state !== meta.task.state && !meta.task.project)
    return `${step.tip}. Drag it onto a project in the tree first`;
  return step.tip;
};

const stateOf = (step: TaskStep): Tab["state"] => {
  if (step.kind === "past" || step.kind === "decided") return "done";
  if (isLive(step.kind) || canMove(step)) return undefined;
  return "waiting";
};

const tabs = computed((): Tab[] =>
  steps.value.map((step, at) => {
    const state = stateOf(step);
    return { id: String(at), label: step.label, tip: tipOf(step), ...(state ? { state } : {}) };
  }),
);
const live = computed(() => {
  const at = steps.value.findIndex((step) => isLive(step.kind));
  return at < 0 ? undefined : String(at);
});

const move = async (state: TaskState, label: string): Promise<void> => {
  moving.value = state;
  failure.value = undefined;
  await task.move(meta.slug, state).catch((error: unknown) => {
    failure.value = failLine(error, `Could not move it to ${label}.`);
  });
  moving.value = undefined;
};

const pick = (id?: string): void => {
  const step = steps.value[Number(id)];
  if (step && canMove(step) && !moving.value) void move(step.state, step.label);
};
</script>

<template>
  <div class="place" data-region="task-strip" :data-moving="!!moving">
    <Tabs label="Where it is in its life" :model-value="live" :tabs="tabs" @update:model-value="pick" />
    <ErrorLine v-if="failure" :text="failure" />
  </div>
</template>

<style scoped>
.place {
  @apply flex flex-col gap-2;
}
</style>

<script lang="ts" setup>
import { ErrorLine, Icon, Tooltip } from "@cela/design";
import type { TaskState } from "~~/shared/types/task";
import type { TaskLook, TaskMeta, TaskStep } from "~/utils/tasks";
import type { TaskStory } from "~/utils/timeline";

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

const move = async (state: TaskState, label: string): Promise<void> => {
  moving.value = state;
  failure.value = undefined;
  await task.move(meta.slug, state).catch((error: unknown) => {
    failure.value = failLine(error, `Could not move it to ${label}.`);
  });
  moving.value = undefined;
};
</script>

<template>
  <div class="place">
    <ol class="strip" aria-label="Where it is in its life" data-region="task-strip" :data-moving="!!moving">
      <template v-for="step in steps" :key="step.label">
        <li v-if="step.joint !== 'none'" class="joint" aria-hidden="true" :data-joint="step.joint" />
        <li class="slot" :aria-current="isLive(step.kind) ? 'step' : undefined">
          <Tooltip v-if="canMove(step)" :label="tipOf(step)">
            <button
              class="step plain-button focusable"
              type="button"
              :data-kind="step.kind"
              :disabled="!!moving"
              @click="move(step.state, step.label)"
            >
              <Icon v-if="step.kind === 'past'" class="check" name="check" :size="12" />
              {{ step.label }}
            </button>
          </Tooltip>
          <Tooltip v-else :label="tipOf(step)">
            <span class="step" :data-kind="step.kind">
              <Icon v-if="step.kind === 'past' || step.kind === 'decided'" class="check" name="check" :size="12" />
              <TaskDot v-else-if="isLive(step.kind)" :look="step.kind" size="sm" />
              {{ step.label }}
            </span>
          </Tooltip>
        </li>
      </template>
    </ol>
    <ErrorLine v-if="failure" :text="failure" />
  </div>
</template>

<style scoped>
.place {
  @apply flex flex-col gap-2;
}

.strip {
  @apply m-0 flex list-none flex-wrap items-center gap-1.5 p-0;
}

.slot {
  @apply flex;
}

.joint {
  @apply h-0.5 w-3 rounded-xs bg-line-strong;
}

.joint[data-joint="primary"] {
  @apply bg-invert;
}

.joint[data-joint="dashed"] {
  @apply h-0 border-t-2 border-dashed border-line-strong bg-transparent;
}

.step {
  @apply box-border inline-flex h-6 items-center gap-1.25 rounded-full border border-line bg-transparent px-2.25 ink-text-caption font-medium text-ink;
}

button.step {
  @apply cursor-pointer transition-colors duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  button.step:hover {
    @apply border-line-strong bg-surface-raised text-ink;
  }
}

button.step:disabled {
  @apply cursor-progress;
}

.step[data-kind="past"],
.step[data-kind="future"] {
  @apply font-medium text-ink-secondary;
}

.step[data-kind="future"] {
  @apply border-dashed border-line-strong;
}

.step[data-kind="running"] {
  @apply border-line-strong bg-surface-raised;
}

.step[data-kind="waiting"] {
  @apply border-line-strong;
}

.step[data-kind="needs"] {
  @apply border-danger text-danger;
}

.step[data-kind="archived"] {
  @apply bg-surface-raised;
}

.step[data-kind="decided"] {
  @apply border-line-strong bg-surface-raised;
}

.check {
  @apply size-2.75 text-ink-secondary;
}

.step[data-kind="decided"] .check {
  @apply text-ink;
}
</style>

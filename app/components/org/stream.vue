<script lang="ts" setup>
import type { OrgMoving } from "~/stores/org";
import type { OrgConversation, OrgTask } from "~/utils/org/seat";
import type { TaskMeta } from "~/utils/workstream/look";

const { depth, list, one, shown } = defineProps<{ depth: number; list: string; one: OrgTask; shown: string[] }>();
const emit = defineEmits<{ menu: [event: MouseEvent, meta: TaskMeta] }>();

const desk = $desk();
const nav = $nav();
const order = $orgOrder();
const carried = useCarriedRow();
const isHot = ref(false);
const failure = ref<string>();

const asStream = computed((): OrgMoving => ({ kind: "stream", key: one.meta.slug, project: list }));

const openConversation = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });

const over = (event: DragEvent): void => {
  if (!carried.value || Workstreams.isArchived(one.meta.task.state)) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  isHot.value = true;
};

const drop = async (event: DragEvent): Promise<void> => {
  const row = carried.value;
  isHot.value = false;
  if (!row || Workstreams.isArchived(one.meta.task.state)) return;
  event.preventDefault();
  event.stopPropagation();
  desk.letGo();
  failure.value = undefined;
  failure.value = await desk.lead(row, one.meta);
};
</script>

<template>
  <div
    class="stream"
    role="none"
    :data-drop="order.sideOf(one.meta.slug)"
    :data-ghost="order.moving?.key === one.meta.slug"
    @dragleave="order.leave"
    @dragover="order.aimAt($event, { target: asStream, shown })"
    @drop="order.land"
  >
    <OrgWorkstreamRow
      :depth="depth"
      :failure="failure"
      :is-hot="!!carried && isHot"
      is-movable
      :one="one"
      @drop="drop"
      @leave="isHot = false"
      @lift="order.lift($event, asStream)"
      @menu="(event) => emit('menu', event, one.meta)"
      @open="openConversation"
      @over="over"
      @release="order.letGo"
    />
  </div>
</template>

<style scoped>
.stream {
  @apply relative flex flex-col;
}

.stream[data-ghost="true"] {
  @apply opacity-50;
}

.stream[data-drop="before"]::before,
.stream[data-drop="after"]::after {
  content: "";
  @apply pointer-events-none absolute right-1 left-5 h-0.5 rounded-full bg-invert;
}

.stream[data-drop="before"]::before {
  @apply -top-px;
}

.stream[data-drop="after"]::after {
  @apply -bottom-px;
}
</style>

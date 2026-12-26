<script lang="ts" setup>
import type { OrgConversation, OrgTask } from "~/utils/org/seat";
import type { TaskMeta } from "~/utils/workstream/look";

const { depth, one } = defineProps<{ depth: number; one: OrgTask }>();
const emit = defineEmits<{ menu: [event: MouseEvent, meta: TaskMeta] }>();

const desk = $desk();
const nav = $nav();
const carried = useCarriedRow();
const leaving = useOrgLeaving();
const root = useTemplateRef<HTMLElement>("root");
const isHot = ref(false);
const failure = ref<string>();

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

onBeforeUnmount(() => {
  if (root.value) leaving.place(root.value, one.meta.slug);
});
</script>

<template>
  <div ref="root" class="stream" role="none" :data-id="one.meta.slug" data-list="streams">
    <OrgWorkstreamRow
      :depth="depth"
      :failure="failure"
      :is-hot="!!carried && isHot"
      :one="one"
      @drop="drop"
      @leave="isHot = false"
      @menu="(event) => emit('menu', event, one.meta)"
      @open="openConversation"
      @over="over"
    />
  </div>
</template>

<style scoped>
.stream {
  @apply relative flex flex-col;
}
</style>

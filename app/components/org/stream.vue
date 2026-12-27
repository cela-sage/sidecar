<script lang="ts" setup>
import type { OrgConversation, OrgTask } from "~/utils/org/seat";
import type { TaskMeta } from "~/utils/workstream/look";

const { depth, one } = defineProps<{ depth: number; one: OrgTask }>();
const emit = defineEmits<{ menu: [event: MouseEvent, meta: TaskMeta] }>();

const nav = $nav();
const leaving = useOrgLeaving();
const root = useTemplateRef<HTMLElement>("root");

const openConversation = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });

onBeforeUnmount(() => {
  if (root.value) leaving.place(root.value, one.meta.slug);
});
</script>

<template>
  <div ref="root" class="stream" role="none" :data-id="one.meta.slug" data-list="streams">
    <OrgWorkstreamRow
      :depth="depth"
      :one="one"
      @menu="(event) => emit('menu', event, one.meta)"
      @open="openConversation"
    />
  </div>
</template>

<style scoped>
.stream {
  @apply relative flex flex-col;
}
</style>

<script lang="ts" setup>
import { Archive, ArchiveRestore, BookText, Pencil, Power, TextAlignStart } from "@lucide/vue";
import type { TaskMeta } from "~/utils/tasks";

const desk = $desk();
const task = $task();
const flow = $projectFlow();
const tree = useOrgTree();
const menu = useTemplateRef<{ openAt: (x: number, y: number) => void }>("menu");
const target = ref<TaskMeta>();

const teamProject = computed(() => {
  const held = target.value?.task;
  return held?.project && Workstreams.isTeam(held) ? held.project : undefined;
});

const one = computed(() => (target.value ? Org.taskIn(tree.value, target.value.slug) : undefined));
const online = computed(() => (one.value ? Org.onlineOf(one.value.leads) : []));
const isArchived = computed(() => !!one.value && Workstreams.isArchived(one.value.status));
const isPermanent = computed(() => !!one.value && Workstreams.isPermanent(one.value.meta.task));
const offlineTip = computed(() => {
  const names = new Intl.ListFormat("en").format(online.value.map((row) => row.agent?.name ?? row.name));
  return `Takes ${names} offline. The Domain Lead, the Solution Lead and your Assistant stay. Undo · ⌘Z`;
});

const openFor = (event: MouseEvent, meta: TaskMeta): void => {
  target.value = meta;
  menu.value?.openAt(event.clientX, event.clientY);
};

const act = (close: () => void, run: (meta: TaskMeta) => unknown): void => {
  const meta = target.value;
  close();
  if (meta) void run(meta);
};

defineExpose({ openFor });
</script>

<template>
  <UiContextMenu ref="menu" data-region="org-task-menu" label="Workstream" width="w-48">
    <template #default="{ close }">
      <UiMenuItem
        v-if="teamProject"
        data-tip="This team's rule, and what its agents load"
        :icon="BookText"
        @click="act(close, (meta) => teamProject && flow.openRules({ project: teamProject, team: meta.slug }))"
        >Rules</UiMenuItem
      >
      <UiMenuItem :icon="Pencil" @click="act(close, (meta) => (desk.renaming = meta.slug))">Rename</UiMenuItem>
      <UiMenuItem :icon="TextAlignStart" @click="act(close, (meta) => (task.describing = meta.slug))"
        >Describe</UiMenuItem
      >
      <template v-if="one">
        <span class="rule" aria-hidden="true" />
        <UiMenuItem
          v-if="isArchived"
          data-tip="Brings it back with its channel. Its agents stay offline · Undo ⌘Z"
          :icon="ArchiveRestore"
          @click="act(close, (meta) => desk.restore(meta))"
          >Restore</UiMenuItem
        >
        <template v-else>
          <UiMenuItem
            v-if="online.length"
            :data-tip="offlineTip"
            :icon="Power"
            tone="destructive"
            @click="act(close, (meta) => desk.takeOffline(meta))"
            >Take its {{ plural(online.length, "agent") }} offline</UiMenuItem
          >
          <span
            v-if="!isPermanent"
            class="archive"
            :data-off="!!online.length"
            :data-tip="
              online.length
                ? 'Take its agents offline first'
                : 'Closes it and its channel. Restore it from Archived · Undo ⌘Z'
            "
          >
            <UiMenuItem :disabled="!!online.length" :icon="Archive" @click="act(close, (meta) => desk.archive(meta))"
              >Archive</UiMenuItem
            >
          </span>
        </template>
      </template>
    </template>
  </UiContextMenu>
</template>

<style scoped>
.rule {
  @apply mx-1.5 my-1 block h-px bg-border;
}

.archive {
  @apply block;
}

.archive[data-off="true"] {
  @apply cursor-not-allowed;
}

.archive[data-off="true"] :deep(.menu-item) {
  @apply pointer-events-none;
}
</style>

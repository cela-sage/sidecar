<script lang="ts" setup>
import { MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { TaskMeta } from "~/utils/tasks";

const desk = $desk();
const task = $task();
const flow = $projectFlow();
const tree = useOrgTree();
const { isOpen, point, openAt } = useMenuAt();
const target = ref<TaskMeta>();

const teamProject = computed(() => {
  const held = target.value?.task;
  return held?.project && Workstreams.isTeam(held) ? held.project : undefined;
});

const one = computed(() => (target.value ? Org.taskIn(tree.value, target.value.slug) : undefined));
const online = computed(() => (one.value ? Org.onlineOf(one.value.leads) : []));
const isArchived = computed(() => !!one.value && Workstreams.isArchived(one.value.status));
const isPermanent = computed(() => !!one.value && Workstreams.isPermanent(one.value.meta.task));
const hasLower = computed(() => isArchived.value || !!online.value.length || !isPermanent.value);
const offlineTip = computed(() => {
  const names = new Intl.ListFormat("en").format(online.value.map((row) => row.agent?.name ?? row.name));
  return `Takes ${names} offline. The Domain Lead, the Solution Lead and your Chief of Staff stay. Undo · ⌘Z`;
});

const openFor = (event: MouseEvent, meta: TaskMeta): void => {
  target.value = meta;
  openAt(event.clientX, event.clientY);
};

const act = (close: () => void, run: (meta: TaskMeta) => unknown): void => {
  const meta = target.value;
  close();
  if (meta) void run(meta);
};

defineExpose({ openFor });
</script>

<template>
  <Popover v-model:open="isOpen" align="start" :at="point" :offset="0" width="w-48">
    <template #default="{ close }">
      <MenuList data-region="org-task-menu" label="Workstream">
        <Tooltip v-if="teamProject" label="This team's rule, and what its agents load">
          <MenuItem
            @click="act(close, (meta) => teamProject && flow.openRules({ project: teamProject, team: meta.slug }))"
            >Rules</MenuItem
          >
        </Tooltip>
        <MenuItem @click="act(close, (meta) => (desk.renaming = meta.slug))">Rename</MenuItem>
        <MenuItem @click="act(close, (meta) => (task.describing = meta.slug))">Describe</MenuItem>
        <template v-if="one && hasLower">
          <MenuSeparator />
          <Tooltip v-if="isArchived" label="Brings it back with its channel. Its agents stay offline · Undo ⌘Z">
            <MenuItem @click="act(close, (meta) => desk.restore(meta))">Restore</MenuItem>
          </Tooltip>
          <template v-else>
            <Tooltip v-if="online.length" :label="offlineTip">
              <MenuItem danger @click="act(close, (meta) => desk.takeOffline(meta))"
                >Take its {{ plural(online.length, "agent") }} offline</MenuItem
              >
            </Tooltip>
            <Tooltip
              v-if="!isPermanent"
              :label="
                online.length
                  ? 'Take its agents offline first'
                  : 'Closes it and its channel. Restore it from Archived · Undo ⌘Z'
              "
            >
              <span class="archive" :data-off="!!online.length">
                <MenuItem :disabled="!!online.length" @click="act(close, (meta) => desk.archive(meta))"
                  >Archive</MenuItem
                >
              </span>
            </Tooltip>
          </template>
        </template>
      </MenuList>
    </template>
  </Popover>
</template>

<style scoped>
.archive {
  @apply block;
}

.archive[data-off="true"] {
  @apply cursor-not-allowed;
}
</style>

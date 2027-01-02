<script lang="ts" setup>
import { MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { TaskMeta } from "~/utils/workstream/look";

const channel = $channel();
const desk = $desk();
const toasts = $toasts();
const task = $task();
const cover = $cover();
const { bell, needs } = $notice();
const tree = useOrgTree();
const { isOpen, point, openAt } = useMenuAt();
const target = ref<TaskMeta>();

const teamProject = computed(() => {
  const held = target.value?.task;
  return held?.project && Workstreams.isTeam(held) ? held.project : undefined;
});

const one = computed(() => (target.value ? Org.taskIn(tree.value, target.value.slug) : undefined));
const around = computed(() => (one.value ? Org.aroundOf(one.value.leads) : []));
const isArchived = computed(() => !!one.value && Workstreams.isArchived(one.value.status));
const hasLower = computed(() => isArchived.value || !!around.value.length);
const offlineTip = computed(() => {
  const names = new Intl.ListFormat("en").format(around.value.map((row) => row.agent?.name ?? row.name));
  return `Puts ${names} to sleep. The Domain Lead and your Project Lead stay. Undo · ⌘Z`;
});

const openFor = (event: MouseEvent, meta: TaskMeta): void => {
  target.value = meta;
  openAt(event.clientX, event.clientY);
};

const read = ({ slug }: TaskMeta): Promise<void> => {
  channel.see(slug);
  return needs.seen(bell.mentions.filter((one) => one.detail.slug === slug));
};

const restore = async (meta: TaskMeta): Promise<void> => {
  const failure = await desk.restore(meta);
  if (failure) toasts.show(withNextStep(failure, "Press Restore on its row in the tree."), "destructive");
};

const act = (close: () => void, run: (meta: TaskMeta) => unknown): void => {
  const meta = target.value;
  close();
  if (meta) void run(meta);
};

defineExpose({ openFor });
</script>

<template>
  <Popover v-model:open="isOpen" align="start" :at="point" :offset="0" :width="56">
    <template #default="{ close }">
      <MenuList data-region="org-task-menu" label="Workstream">
        <Tooltip v-if="teamProject" label="This team's rule, and what its agents load">
          <MenuItem
            @click="act(close, (meta) => teamProject && cover.openRules({ project: teamProject, team: meta.slug }))"
          >
            Rules
          </MenuItem>
        </Tooltip>
        <MenuItem v-if="one?.own === 'raised' || one?.own === 'unseen'" @click="act(close, read)">
          {{ one.own === "raised" ? "Dismiss" : "Mark as read" }}
        </MenuItem>
        <MenuItem @click="act(close, (meta) => (desk.renaming = meta.slug))">Rename</MenuItem>
        <MenuItem @click="act(close, (meta) => (task.describing = meta.slug))">Describe</MenuItem>
        <template v-if="one && hasLower">
          <MenuSeparator />
          <Tooltip v-if="isArchived" label="Brings it back with its channel. Its agents stay asleep · Undo ⌘Z">
            <MenuItem @click="act(close, restore)">Restore</MenuItem>
          </Tooltip>
          <Tooltip v-else-if="around.length" :label="offlineTip">
            <MenuItem danger @click="act(close, (meta) => desk.takeOffline(meta))">
              Put its {{ plural(around.length, "agent") }} to sleep
            </MenuItem>
          </Tooltip>
        </template>
      </MenuList>
    </template>
  </Popover>
</template>

<script lang="ts" setup>
import { Badge, MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { Project } from "~~/shared/types/workstream/state";

const emit = defineEmits<{ close: [] }>();

const task = $task();
const ticket = $ticket();
const nav = $nav();
const { flow, lead: projectLead } = $project();
const { prompt } = $composer();
const bar = $frontProject();
const { needs } = $notice();
const canPick = ShellPicks.canPick();
// The tree's own order of keys, so a project's icon takes the same hue here as in the tree.
const keys = computed(() => task.projects.map((one) => one.key));
const others = computed(() => task.projects.filter((one) => one.key !== bar.project?.key));

const choose = (key: string): void => {
  emit("close");
  bar.pick(key);
  if (ticket.project) nav.go({ kind: "board", project: key });
  else projectLead.open();
};

const openNew = (): void => {
  emit("close");
  flow.openNew();
};

const act = (change: (project: Project) => unknown): void => {
  const open = bar.project;
  emit("close");
  if (open) void change(open);
};
</script>

<template>
  <MenuList label="Projects">
    <MenuItem v-for="one in others" :key="one.key" @click="choose(one.key)">
      <span class="project">
        <ProjectFace
          :icon="one.icon"
          :image="one.image"
          :name="one.name"
          :project="one.key"
          :tint="Tasks.tintOf(one.key, keys)"
        />
        <span class="name">{{ one.name }}</span>
        <Badge v-if="needs.needsIn(one.key).cards.length" needs>{{ needs.needsIn(one.key).cards.length }}</Badge>
      </span>
    </MenuItem>
    <template v-if="bar.project">
      <MenuSeparator v-if="others.length" />
      <Tooltip :label="`Tell ${projectLead.look.name} what to change`" side="bottom">
        <MenuItem @click="act((one) => prompt.compose({ project: one.key, said: `Change ${one.name}: ` }))">
          Change {{ bar.project.name }}
        </MenuItem>
      </Tooltip>
      <ProjectPickGate>
        <MenuItem :disabled="!canPick" @click="act((one) => flow.addFolders(one))">Add a folder</MenuItem>
      </ProjectPickGate>
      <Tooltip :label="`${projectLead.look.name} asks you once, with Touch ID. Your folders stay`" side="bottom">
        <MenuItem danger @click="act((one) => prompt.compose({ project: one.key, said: `Remove ${one.name}` }))">
          Remove project
        </MenuItem>
      </Tooltip>
    </template>
    <MenuSeparator />
    <Tooltip label="Folders in, an organization out" side="bottom">
      <MenuItem @click="openNew">New project</MenuItem>
    </Tooltip>
  </MenuList>
</template>

<style scoped>
.project {
  @apply flex min-w-0 items-center gap-2;
}

.name {
  @apply min-w-0 flex-1 truncate;
}
</style>

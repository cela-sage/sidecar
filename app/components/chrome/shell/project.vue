<script lang="ts" setup>
import { Badge, MenuItem, MenuLabel, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { Project } from "~~/shared/types/workstream/state";

const emit = defineEmits<{ close: [] }>();

const task = $task();
const ticket = $ticket();
const nav = $nav();
const flow = $projectFlow();
const quick = $quickPrompt();
const bar = $frontProject();
const stack = $noticeStack();
const canPick = ShellPicks.canPick();
// The tree's own order of keys, so a project's icon takes the same hue here as in the tree.
const keys = computed(() => task.projects.map((one) => one.key));

const choose = (key: string): void => {
  emit("close");
  bar.pick(key);
  if (ticket.project) nav.go({ kind: "board", project: key });
};

const openNew = (): void => {
  emit("close");
  flow.openNew();
};

const act = (run: (project: Project) => unknown): void => {
  const open = bar.project;
  emit("close");
  if (open) void run(open);
};
</script>

<template>
  <MenuList label="Projects">
    <MenuItem
      v-for="one in task.projects"
      :key="one.key"
      :checked="one.key === bar.project?.key"
      radio
      @click="choose(one.key)"
    >
      <span class="project">
        <ProjectFace
          :icon="one.icon"
          :image="one.image"
          :name="one.name"
          :project="one.key"
          :tint="Tasks.tintOf(one.key, keys)"
        />
        <span class="name">{{ one.name }}</span>
        <Badge v-if="stack.needsIn(one.key)">{{ stack.needsIn(one.key) }}</Badge>
      </span>
    </MenuItem>
    <template v-if="bar.project">
      <MenuSeparator />
      <MenuLabel>{{ bar.project.name }}</MenuLabel>
      <Tooltip label="Tell Chief of Staff what to change" side="bottom">
        <MenuItem @click="act((one) => quick.compose({ project: one.key, said: `Change ${one.name}: ` }))"
          >Change {{ bar.project.name }}</MenuItem
        >
      </Tooltip>
      <ProjectPickGate>
        <MenuItem :disabled="!canPick" @click="act((one) => flow.addFolders(one))">Add a folder</MenuItem>
      </ProjectPickGate>
      <Tooltip label="Chief of Staff asks you once, with Touch ID. Your folders stay" side="bottom">
        <MenuItem danger @click="act((one) => quick.compose({ project: one.key, said: `Remove ${one.name}` }))"
          >Remove project</MenuItem
        >
      </Tooltip>
    </template>
    <MenuSeparator />
    <Tooltip label="Folders in, an organisation out" side="bottom">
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

<script lang="ts" setup>
import { MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";

const emit = defineEmits<{ close: [] }>();

const task = $task();
const ticket = $ticket();
const nav = $nav();
const flow = $projectFlow();
const bar = $frontProject();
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
      </span>
    </MenuItem>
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

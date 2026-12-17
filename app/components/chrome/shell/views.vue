<script lang="ts" setup>
import { Rail, type RailItem } from "@cela/design";

const dock = $dock();
const ticket = $ticket();
const task = $task();
const nav = $nav();
const bar = $frontProject();

const boarded = computed(() => bar.project ?? task.projects[0]);
const isTerminal = computed(() => dock.isOpen && dock.tool === "terminal");

const GO: Record<string, () => void> = {
  board: () => {
    if (ticket.project) return ticket.toBoard();
    if (boarded.value) nav.go({ kind: "board", project: boarded.value.key });
  },
  org: () => ticket.close(),
  terminal: () => (isTerminal.value ? dock.toggle() : dock.open("terminal")),
};

const items = computed((): RailItem[] => [
  { current: !ticket.project, icon: "org", id: "org", label: "Org" },
  { current: !!ticket.project, icon: "board", id: "board", label: "Board" },
]);

const bottom = computed((): RailItem[] => [
  { icon: "terminal", id: "terminal", kbd: "⌥F12", label: "Terminal", pressed: isTerminal.value },
]);

void task.loadProjects();

const select = (item: RailItem): void => {
  if (item.id) GO[item.id]?.();
};
</script>

<template>
  <Rail side="left" :bottom="bottom" class="justify-self-center" :items="items" label="Views" @select="select">
    <template #foot>
      <ChromeMore />
    </template>
  </Rail>
</template>

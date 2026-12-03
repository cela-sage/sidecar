<script lang="ts" setup>
import { ChevronDown, Plus } from "@lucide/vue";

const task = $task();
const ticket = $ticket();
const nav = $nav();
const flow = $projectFlow();
const bar = $frontProject();

const letterOf = (name: string): string => name.charAt(0).toUpperCase();

const choose = (key: string, close: () => void): void => {
  close();
  bar.pick(key);
  if (ticket.project) nav.go({ kind: "board", project: key });
};

const open = (close: () => void): void => {
  close();
  flow.openNew();
};

void task.loadProjects();
</script>

<template>
  <UiPopover placement="bottom" width="w-56">
    <template #trigger>
      <button class="chip plain-button focusable" type="button" aria-haspopup="menu" data-tip="Switch project">
        <ProjectFace
          v-if="bar.project"
          :icon="bar.project.icon"
          :image="bar.project.image"
          :letter="letterOf(bar.project.name)"
          size="sm"
        />
        <span class="ink-text-body-strong">{{ bar.project?.name ?? "No project" }}</span>
        <UiIcon class="dim" :icon="ChevronDown" size="xs" />
      </button>
    </template>
    <template #default="{ close }">
      <UiMenuItem
        v-for="one in task.projects"
        :key="one.key"
        :aria-pressed="one.key === bar.project?.key"
        @click="choose(one.key, close)"
      >
        <ProjectFace :icon="one.icon" :image="one.image" :letter="letterOf(one.name)" size="sm" />{{ one.name }}
      </UiMenuItem>
      <UiMenuItem :icon="Plus" data-tip="Folders in, an organisation out" @click="open(close)">New project</UiMenuItem>
    </template>
  </UiPopover>
</template>

<style scoped>
.chip {
  @apply inline-flex h-7 flex-none items-center gap-1.5 rounded-lg border-0 bg-transparent px-2 text-ink transition-colors duration-instant ease-out hover:bg-surface-raised;
}

.dim {
  @apply text-ink-secondary;
}
</style>

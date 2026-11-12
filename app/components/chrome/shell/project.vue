<script lang="ts" setup>
import { ChevronDown } from "@lucide/vue";

const task = $task();
const nav = $nav();
const project = useFrontProject();

const letterOf = (name: string): string => name.charAt(0).toUpperCase();

void task.loadProjects();
</script>

<template>
  <UiPopover v-if="project" placement="bottom" width="w-56">
    <template #trigger>
      <button class="chip plain-button focusable" type="button" aria-haspopup="menu" data-tip="Switch project">
        <ProjectFace :icon="project.icon" :image="project.image" :letter="letterOf(project.name)" size="sm" />
        <span class="typo-body-strong">{{ project.name }}</span>
        <UiIcon class="dim" :icon="ChevronDown" size="xs" />
      </button>
    </template>
    <template #default="{ close }">
      <UiMenuItem
        v-for="one in task.projects"
        :key="one.key"
        :aria-pressed="one.key === project.key"
        @click="(close(), nav.go({ kind: 'board', project: one.key }))"
      >
        <ProjectFace :icon="one.icon" :image="one.image" :letter="letterOf(one.name)" size="sm" />{{ one.name }}
      </UiMenuItem>
    </template>
  </UiPopover>
</template>

<style scoped>
.chip {
  @apply inline-flex h-7 flex-none items-center gap-1.5 rounded-lg border-0 bg-transparent px-2 text-fg transition-colors duration-(--duration-press) ease-out hover:bg-sunken;
}

.dim {
  @apply text-muted;
}
</style>

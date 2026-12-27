<script lang="ts" setup>
const task = $task();
</script>

<template>
  <nav class="projects" aria-label="Your projects" data-region="chief-projects" role="tree">
    <ChiefProject v-for="project in task.projects" :key="project.key" :project="project" />
  </nav>
</template>

<style scoped>
.projects {
  @apply flex min-h-0 flex-1 flex-col overflow-y-auto px-2;
}
</style>

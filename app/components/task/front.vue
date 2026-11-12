<script lang="ts" setup>
const sc = useSidecar();
const task = $task();

const meta = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === task.slug));
const project = computed(() => task.projects.find((one) => one.key === meta.value?.task.project));
const rail = computed(() => (meta.value ? Tasks.railOf(sc.sessions.value, meta.value.slug) : []));
const conversation = useHolder(
  () => rail.value,
  () => meta.value?.task.lead,
);
</script>

<template>
  <section class="front" data-region="task-front">
    <TaskSheet v-if="meta" class="sheet" :conversation="conversation" :meta="meta" :project="project" :rail="rail" />
    <UiSurface v-else class="missing" pad="none" variant="raised">
      <UiStateMessage align="center">This workstream is not in the catalogue.</UiStateMessage>
    </UiSurface>
  </section>
</template>

<style scoped>
.front {
  @apply absolute inset-0 flex;
}

.sheet {
  @apply flex-1;
}

.front :deep(.slot > [data-surface="raised"]:not([data-expanded="true"])) {
  @apply rounded-none border-0 shadow-none;
}

.missing {
  @apply flex flex-1 items-center justify-center;
}
</style>

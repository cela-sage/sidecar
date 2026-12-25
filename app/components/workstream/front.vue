<script lang="ts" setup>
const sidecar = $sidecar();
const task = $task();

const meta = computed(() => Tasks.withDomains(sidecar.catalogue).find((one) => one.slug === task.slug));
const project = computed(() => task.projects.find((one) => one.key === meta.value?.task.project));
const rail = computed(() => (meta.value ? Tasks.railOf(sidecar.sessions, meta.value) : []));
const conversation = useHolder(
  () => rail.value,
  () => meta.value?.task.lead,
);
</script>

<template>
  <section class="front" data-region="task-front">
    <WorkstreamSheet
      v-if="meta"
      class="sheet"
      :conversation="conversation"
      :meta="meta"
      :project="project"
      :rail="rail"
    />
    <div v-else class="missing">
      <p class="state">This workstream is not in the catalogue.</p>
    </div>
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
  @apply flex flex-1 items-center justify-center rounded-xl bg-surface-raised;
}

.state {
  @apply state-line text-center;
}
</style>

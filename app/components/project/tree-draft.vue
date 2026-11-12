<script lang="ts" setup>
const np = $newProject();
const flow = $projectFlow();

const isRunning = computed(() => np.phase === "reading" || np.phase === "proposing");
const domains = computed(() => np.draft.domains);
const letter = computed(() => np.draft.name.slice(0, 1).toUpperCase());

const open = (): void => flow.openNew(flow.place.view === "new" ? flow.place.step : "folders");
</script>

<template>
  <div class="draft" role="group" aria-label="The project you are creating">
    <OrgHead
      :has-chevron="false"
      is-draft
      kind="project"
      :mark="isRunning ? 'working' : undefined"
      :name="np.draft.name || 'New project'"
      tag="draft"
      tag-tip="It does not exist yet"
      tip="Open this draft"
      @name="open"
    >
      <template #lead>
        <ProjectFace :icon="np.draft.icon" :image="np.draft.image" :letter="letter" />
      </template>
      <span v-if="domains.length === 1" class="tile" data-tip="A Domain Lead starts here when you press Create" />
      <UiButton data-tip="Forget this draft" size="xs" variant="outline" @click="np.discard()">Discard</UiButton>
    </OrgHead>
    <template v-if="domains.length > 1">
      <OrgHead
        v-for="domain in domains"
        :key="domain.id"
        :depth="1"
        :has-chevron="false"
        is-draft
        kind="domain"
        :name="domain.name"
        @name="open"
      >
        <span class="tile" data-tip="A Domain Lead starts here when you press Create" />
      </OrgHead>
    </template>
  </div>
</template>

<style scoped>
.draft {
  @apply mt-1.5 flex flex-col gap-px;
}

.tile {
  @apply size-4 flex-none rounded-sm border border-dashed border-border-strong;
}
</style>

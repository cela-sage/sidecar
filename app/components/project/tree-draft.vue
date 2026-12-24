<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
const np = $newProject();
const flow = $projectFlow();
const proposal = $projectProposal();
const rules = $projectRule();
const voices = $projectVoices();

const isRunning = computed(() => np.draft.isAwaiting && proposal.phase !== "failed");
const domains = computed(() => np.draft.domains);

const open = (): void => {
  if (flow.place.view !== "new") flow.openNew();
};

const discard = (): void => {
  rules.clear();
  voices.clear();
  proposal.discard();
  flow.forget();
};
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
        <ProjectFace :icon="np.draft.icon" :image="np.draft.image" :name="np.draft.name" />
      </template>
      <Tooltip v-if="domains.length === 1" label="A Domain Lead starts here when the project does">
        <span class="tile" />
      </Tooltip>
      <Tooltip label="Forget this draft">
        <Button size="sm" @click="discard">Discard</Button>
      </Tooltip>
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
        <Tooltip label="A Domain Lead starts here when the project does">
          <span class="tile" />
        </Tooltip>
      </OrgHead>
    </template>
  </div>
</template>

<style scoped>
.draft {
  @apply mt-1.5 flex flex-col gap-px;
}

.tile {
  @apply size-4 flex-none rounded-sm border border-dashed border-line-strong;
}
</style>

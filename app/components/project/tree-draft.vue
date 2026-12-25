<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
const { editor, flow, outfits, proposal, rules, voices } = $project();

const isRunning = computed(() => editor.draft.isAwaiting && proposal.phase !== "failed");
const domains = computed(() => editor.draft.domains);

const discard = (): void => {
  rules.clear();
  outfits.clear();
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
      :name="editor.draft.name || 'New project'"
      :tag="isRunning ? 'drafting' : 'draft'"
      tag-tip="It does not exist yet"
      tip="Open this draft"
      @name="flow.openNew()"
    >
      <template #lead>
        <ProjectFace :icon="editor.draft.icon" :image="editor.draft.image" :name="editor.draft.name" />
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
        @name="flow.openNew()"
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

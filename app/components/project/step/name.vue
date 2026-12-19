<script lang="ts" setup>
import { Button, Fold } from "@cela/design";

const np = $newProject();
const isRuleOpen = ref(false);

const rule = computed({
  get: () => np.draft.rule,
  set: (next: string) => np.editRule(next),
});
const isDrafting = computed(() => np.draft.ruleChoice === "waiting" && np.proposal?.rule.state === "drafting");

const editName = (name: string): void => {
  np.draft.name = name;
  np.draft.isNamed = true;
  np.nameDraft();
};

const editToken = (token: string): void => {
  np.draft.token = token;
  np.draft.isTokened = true;
};
</script>

<template>
  <div class="name">
    <ProjectFaceForm
      :icon="np.draft.icon"
      :image="np.draft.image"
      :is-name-proposed="!np.draft.isNamed"
      :name="np.draft.name"
      :token="np.draft.token"
      :token-clash="np.tokenClash?.name"
      @face="np.setFace"
      @name="editName"
      @token="editToken"
    />
    <div class="rules-row">
      <Button size="sm" variant="ghost" :aria-expanded="isRuleOpen" @click="isRuleOpen = !isRuleOpen">
        {{ isRuleOpen ? "Close the rules" : "Rules" }}
      </Button>
      <span class="rules-note">The CLAUDE.md every agent on {{ np.draft.name || "it" }} reads.</span>
    </div>
    <Fold :open="isRuleOpen">
      <div class="rule">
        <ProjectRuleEditor
          v-model="rule"
          :is-draft="np.draft.ruleChoice !== 'edited'"
          :is-drafting="isDrafting"
          draft-tip="Agents read it as a draft until you edit it"
          title="Project rule"
        />
      </div>
    </Fold>
  </div>
</template>

<style scoped>
.name {
  @apply flex flex-col gap-3;
}

.rules-row {
  @apply flex items-center gap-2.5;
}

.rules-note {
  @apply ink-text-caption text-ink-secondary;
}

.rule {
  @apply flex h-90 flex-col;
}
</style>

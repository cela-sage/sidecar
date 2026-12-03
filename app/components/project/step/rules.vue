<script lang="ts" setup>
import { ChevronDown } from "@lucide/vue";

const np = $newProject();
const flow = $projectFlow();
const isDomainsOpen = ref(false);
const isEditing = ref(false);

const rule = computed(() => np.proposal?.rule);
const isDrafting = computed(() => np.draft.ruleChoice === "waiting" && rule.value?.state === "drafting");
const isStarter = computed(() => rule.value?.state === "none" || rule.value?.state === "failed");
const text = computed({
  get: () => np.draft.rule,
  set: (next: string) => np.editRule(next),
});

const meta = computed(() => {
  if (rule.value?.state === "failed") return "the draft did not finish";
  if (rule.value?.state === "none") return "no CLAUDE.md in these folders";
  const files = `${np.claudeFiles} CLAUDE.md file${np.claudeFiles === 1 ? "" : "s"}`;
  return isDrafting.value ? `reading ${files}` : `drafted from ${files}`;
});

const receipts = computed(() => (rule.value?.state === "drafted" ? rule.value.receipts : []));
const isShowingReceipts = computed(
  () => !isEditing.value && np.draft.ruleChoice === "proposed" && !!receipts.value.length,
);

const isDraftChip = computed(() => np.draft.ruleChoice === "proposed");
const isSaved = computed(() => np.draft.ruleChoice === "edited");
const showDomains = computed(() => !flow.isNarrow || isDomainsOpen.value);
</script>

<template>
  <div class="rules">
    <div v-if="!flow.isNarrow" class="said">
      <h2 class="h2">{{ isStarter ? "A rule to start from" : "Your project's rule" }}</h2>
      <p class="sub">
        {{
          isStarter
            ? "None of your folders has a CLAUDE.md, so this is a starting point to fill in."
            : "Every agent in this project reads it. It is drafted from your folders' own files, which stay as they are."
        }}
      </p>
    </div>
    <div class="row">
      <ProjectRuleEditor
        v-model="text"
        :is-draft="isDraftChip"
        :is-drafting="isDrafting"
        :is-saved="isSaved"
        :is-showing-receipts="isShowingReceipts"
        :meta="meta"
        title="Project rule"
      >
        <template #above>
          <ProjectRuleReceipts v-if="isShowingReceipts" :receipts="receipts" :text="text" @edit="isEditing = true" />
        </template>
      </ProjectRuleEditor>
      <button
        v-if="flow.isNarrow"
        class="fold plain-button focusable"
        type="button"
        :aria-expanded="isDomainsOpen"
        @click="isDomainsOpen = !isDomainsOpen"
      >
        <span class="fold-label">Domain rules</span>
        <span class="count">{{ np.draft.domains.length }}</span>
        <UiIcon :icon="ChevronDown" size="xs" />
      </button>
      <div v-if="showDomains" class="side">
        <span class="eye mono-meta">Domain rules</span>
        <div class="list" role="list">
          <label v-for="domain in np.draft.domains" :key="domain.id" class="line" role="listitem">
            <span class="name">{{ domain.name }}</span>
            <textarea
              class="field"
              :aria-label="`The rule of ${domain.name}`"
              :placeholder="`What ${domain.name} decides, and how its agents work.`"
              rows="2"
              :value="domain.rule"
              @input="np.setDomainRule(domain.id, ($event.target as HTMLTextAreaElement).value)"
            />
          </label>
        </div>
        <p class="note">One line each for now. Each Domain Lead keeps its own from here.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rules {
  @apply flex size-full min-h-0 flex-col gap-4 p-6;
}

.said {
  @apply flex flex-none flex-col gap-1.5;
}

.h2 {
  @apply m-0 ink-text-heading font-medium tracking-tight;
}

.sub {
  @apply m-0 ink-text-body text-pretty text-ink-secondary;
}

.row {
  @apply flex min-h-0 flex-1 gap-4;
}

.side {
  @apply flex w-72.5 flex-none flex-col gap-1.5;
}

.eye {
  @apply px-0.5 text-ink-tertiary;
}

.list {
  @apply flex flex-col overflow-hidden rounded-lg border border-line;
}

.line {
  @apply flex cursor-text flex-col gap-0.75 border-t border-line px-3 py-2.5 first:border-t-0 hover:bg-surface-raised;
}

.name {
  @apply ink-text-caption font-medium;
}

.field {
  @apply resize-none border-0 bg-transparent p-0 ink-text-caption text-ink outline-none placeholder:text-ink-secondary;
}

.note {
  @apply m-0 mx-0.5 mt-1 ink-text-caption text-pretty text-ink-secondary;
}

.fold {
  @apply flex h-9.5 flex-none items-center gap-2 rounded-lg border border-line bg-surface px-3 text-left ink-text-caption font-medium text-ink;
}

.fold-label {
  @apply min-w-0 flex-1;
}

.count {
  @apply ink-text-meta font-medium text-ink-secondary;
}

@media (max-width: 1099px) {
  .row {
    @apply flex-col;
  }

  .side {
    @apply w-full;
  }
}
</style>

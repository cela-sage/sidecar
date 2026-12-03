<script lang="ts" setup>
import { useDebounceFn } from "@vueuse/core";
import type { RuleAddress } from "~~/lib/sidecar/rules";

interface ScopeRead {
  text: string;
  isDraft: boolean;
  draftsInProject: number;
}

const SAVE_MS = 600;

const { address, title } = defineProps<{ address: RuleAddress; title: string }>();

const events = useEvents();
const task = $task();
const held = ref("");
const isDraft = ref(false);
const isDirty = ref(false);
const isSaved = ref(false);
const isHistory = ref(false);
const drafts = ref(0);
const refusal = ref<string>();

const path = computed(() => `/api/projects/${encodeURIComponent(address.project)}`);
const query = computed(() => ({
  ...(address.domain ? { domain: address.domain } : {}),
  ...(address.team ? { team: address.team } : {}),
}));
const isBlank = computed(() => !held.value.replace(/<!--[\s\S]*?-->/g, "").trim());
const meta = computed(
  () => `the sidecar's store · ${plural(held.value.trim() ? held.value.trim().split("\n").length : 0, "line")}`,
);

const load = async (): Promise<void> => {
  const rule = await $fetch<ScopeRead>(`${path.value}/rule`, { query: query.value }).catch((error: unknown) => {
    refusal.value = failReason(error) ?? "The scope could not be read.";
    return undefined;
  });
  if (!rule) return;
  isDraft.value = rule.isDraft;
  drafts.value = rule.draftsInProject;
  if (!isDirty.value) held.value = rule.text;
};

const save = async (): Promise<void> => {
  try {
    await $fetch(`${path.value}/rule`, { body: { text: held.value }, method: "PUT", query: query.value });
    isDirty.value = false;
    isSaved.value = true;
    isDraft.value = false;
    refusal.value = undefined;
  } catch (error: unknown) {
    refusal.value = failReason(error) ?? "The scope was not saved.";
  }
};

const saveSoon = useDebounceFn(save, SAVE_MS);

const text = computed({
  get: () => held.value,
  set: (next: string) => {
    held.value = next;
    isDirty.value = true;
    isSaved.value = false;
    void saveSoon();
  },
});

const useAll = async (): Promise<void> => {
  await $fetch(`${path.value}/rule`, { body: { useAll: true }, method: "PUT" }).catch((error: unknown) => {
    refusal.value = failReason(error) ?? "The drafts were not used.";
  });
  await load();
};

const showHistory = (): void => {
  task.face = "history";
  isHistory.value = true;
};

const hideHistory = (): void => {
  task.face = "document";
  isHistory.value = false;
};

watch(
  () => [address.project, address.domain, address.team],
  () => {
    isDirty.value = false;
    isSaved.value = false;
    hideHistory();
    void load();
  },
  { immediate: true },
);

events.on("rule.changed", ({ data }) => {
  if (data.project === address.project) void load();
});
</script>

<template>
  <div v-if="isHistory" class="history">
    <div class="back">
      <button class="quiet plain-button focusable" type="button" @click="hideHistory">Back to Scope</button>
    </div>
    <div class="sheet"><TaskFront /></div>
  </div>
  <div v-else class="scope">
    <ProjectRuleEditor
      v-model="text"
      draft-tip="No agent loads it until you use it"
      :is-draft="isDraft"
      :is-saved="isSaved"
      :meta="meta"
      :title="title"
    >
      <template #actions>
        <button
          class="quiet plain-button focusable"
          type="button"
          data-tip="This workstream's history"
          @click="showHistory"
        >
          History
        </button>
      </template>
      <template #band>
        <div v-if="refusal" class="band" role="alert">
          <UiFieldMessage>{{ refusal }}</UiFieldMessage>
        </div>
        <div v-else-if="isDraft" class="band" role="status">
          <span class="band-text">This is a draft, and no agent loads it until you use it.</span>
          <UiButton size="xs" @click="save">Use it</UiButton>
          <UiButton v-if="drafts > 1" size="xs" variant="outline" @click="useAll">Use all {{ drafts }} drafts</UiButton>
        </div>
        <div v-else-if="isBlank" class="band" role="status">
          <span class="band-text">No scope yet. Onboard this project again to have one written, or write it here.</span>
        </div>
      </template>
      <template #above><ChannelScopeSeats v-if="task.slug" :slug="task.slug" /></template>
    </ProjectRuleEditor>
  </div>
</template>

<style scoped>
.scope {
  @apply absolute inset-0 flex p-4;
}

.history {
  @apply absolute inset-0 flex flex-col;
}

.back {
  @apply flex h-9 flex-none items-center border-b border-b-line px-3;
}

.sheet {
  @apply relative min-h-0 flex-1;
}

.quiet {
  @apply flex-none border-0 bg-transparent px-1 ink-text-caption font-medium whitespace-nowrap text-ink-secondary hover:text-ink;
}

.band {
  @apply flex min-h-11 flex-none items-center gap-2.5 border-b border-b-line bg-surface-raised py-1.75 pr-2 pl-3.5;
}

.band-text {
  @apply min-w-0 flex-1 ink-text-caption text-pretty text-ink;
}
</style>

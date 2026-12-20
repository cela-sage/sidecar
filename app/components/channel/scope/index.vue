<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import { useDebounceFn } from "@vueuse/core";
import type { RuleAddress } from "~~/lib/rule/store";

interface ScopeRead {
  text: string;
}

const SAVE_MS = 600;

const { address, title } = defineProps<{ address: RuleAddress; title: string }>();

const events = useEvents();
const task = $task();
const held = ref("");
const isDirty = ref(false);
const isSaved = ref(false);
const isHistory = ref(false);
const refusal = ref<string>();

const path = computed(() => `/api/projects/${encodeURIComponent(address.project)}`);
const query = computed(() => ({
  ...(address.domain ? { domain: address.domain } : {}),
  ...(address.team ? { team: address.team } : {}),
}));
const isBlank = computed(() => !held.value.replace(/<!--[\s\S]*?-->/g, "").trim());
const meta = computed(
  () => `Sidecar's store · ${plural(held.value.trim() ? held.value.trim().split("\n").length : 0, "line")}`,
);

const load = async (): Promise<void> => {
  const rule = await $fetch<ScopeRead>(`${path.value}/rule`, { query: query.value }).catch((error: unknown) => {
    refusal.value = failReason(error) ?? "The scope could not be read.";
    return undefined;
  });
  if (!rule) return;
  if (!isDirty.value) held.value = rule.text;
};

const save = async (): Promise<void> => {
  try {
    await $fetch(`${path.value}/rule`, { body: { text: held.value }, method: "PUT", query: query.value });
    isDirty.value = false;
    isSaved.value = true;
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
      <Button class="quiet" size="sm" variant="ghost" @click="hideHistory">Back to Scope</Button>
    </div>
    <div class="sheet"><WorkstreamFront /></div>
  </div>
  <div v-else class="scope">
    <ProjectRuleEditor v-model="text" :is-saved="isSaved" :meta="meta" :title="title">
      <template #actions>
        <Button class="quiet" size="sm" variant="ghost" @click="showHistory">History</Button>
      </template>
      <template #band>
        <div v-if="refusal" class="band">
          <ErrorLine :text="refusal" />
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
  @apply flex-none;
}

.band {
  @apply flex min-h-11 flex-none items-center gap-2.5 border-b border-b-line bg-surface-raised py-1.75 pr-2 pl-3.5;
}

.band-text {
  @apply min-w-0 flex-1 ink-text-caption text-pretty text-ink;
}
</style>
